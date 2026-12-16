import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  FileEdit,
  FileText,
  Languages,
  LayoutDashboard,
  Moon,
  Palette,
  Sun,
} from 'lucide-react';
import { BijoyView } from './components/BijoyView';
import { DashboardView } from './components/DashboardView';
import { EditorView } from './components/EditorView';
import { LibraryView } from './components/LibraryView';
import { NotesView } from './components/NotesView';
import { PdfReaderModal } from './components/PdfReaderModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ACCENT_THEMES, ThemeSheet } from './components/ThemeSheet';
import { bijoy2uni } from './lib/bijoy';
import {
  BUILTIN_FONT_META,
  buildPdfPages,
  deriveTitleFromText,
  rotateImage90,
  sanitizeFileName,
  shrinkImage,
} from './lib/pdfRenderer';
import { dataUrlPagesToPdfInputs, makePdf } from './lib/pdfWriter';
import {
  clearDraft,
  deleteLibraryPdf,
  getAllStoredFonts,
  getAppAccentTheme,
  getAppDarkMode,
  getAppSurfaceMode,
  getCustomBijoyMap,
  getDashboardStats,
  getLibraryPdfs,
  getNotes,
  getReadingProgress,
  loadDraft,
  pruneLibraryPdfs,
  recordPdfActivity,
  saveCustomBijoyMap,
  saveDraft,
  saveLibraryPdf,
  saveStoredFont,
  setAppAccentTheme,
  setAppDarkMode,
  setAppSurfaceMode,
  setNotes,
  triggerFileDownload,
} from './lib/storage';
import {
  DEFAULT_PDF_SETTINGS,
  type ActiveTab,
  type AppAccentTheme,
  type AppSurfaceMode,
  type DashboardStats,
  type FontOption,
  type LibraryPdfItem,
  type PdfImageItem,
  type PdfSettings,
  type ReadingProgressMap,
  type SavedNote,
} from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [darkMode, setDarkMode] = useState<boolean>(getAppDarkMode);
  const [accentTheme, setAccentTheme] = useState<AppAccentTheme>(getAppAccentTheme);
  const [surfaceMode, setSurfaceMode] = useState<AppSurfaceMode>(getAppSurfaceMode);
  const [themeSheetOpen, setThemeSheetOpen] = useState(false);

  const [settings, setSettings] = useState<PdfSettings>(DEFAULT_PDF_SETTINGS);
  const [images, setImages] = useState<PdfImageItem[]>([]);
  const [customFonts, setCustomFonts] = useState<string[]>([]);
  const [fontRefreshTick, setFontRefreshTick] = useState(0);

  const [livePreview, setLivePreview] = useState(true);
  const [previewPages, setPreviewPages] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [draftMsg, setDraftMsg] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const [notes, setNotesState] = useState<SavedNote[]>(getNotes);
  const [customBijoyMap, setCustomBijoyMap] = useState<string>(getCustomBijoyMap);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats>(getDashboardStats);

  const [library, setLibrary] = useState<LibraryPdfItem[]>([]);
  const [progressMap, setProgressMap] = useState<ReadingProgressMap>(getReadingProgress);
  const [savePdfToBrowser, setSavePdfToBrowser] = useState(true);
  const [readerMsg, setReaderMsg] = useState('');

  const [readerState, setReaderState] = useState<{
    open: boolean;
    data: ArrayBuffer | null;
    name: string;
    id: string | null;
  }>({ open: false, data: null, name: '', id: null });

  const lastAutoRef = useRef('document');
  const draftTimerRef = useRef<number | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const previewTokRef = useRef(0);
  const hydratedRef = useRef(false);

  // Sync dark mode, accent theme, and paper surface tone on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    setAppDarkMode(darkMode);
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', accentTheme);
    setAppAccentTheme(accentTheme);
  }, [accentTheme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-surface', surfaceMode);
    setAppSurfaceMode(surfaceMode);
  }, [surfaceMode]);

  useEffect(() => {
    const activeHex =
      ACCENT_THEMES.find((t) => t.id === accentTheme)?.hex || '#0F766E';
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', darkMode ? '#020617' : activeHex);
  }, [accentTheme, darkMode]);

  const registerFontFace = useCallback(async (name: string, buf: ArrayBuffer) => {
    const ff = new FontFace(name, buf);
    await ff.load();
    document.fonts.add(ff);
    setCustomFonts((prev) => (prev.includes(name) ? prev : [...prev, name]));
  }, []);

  // Init stored fonts & restore draft on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = await getAllStoredFonts();
        for (const f of stored) {
          if (!active) return;
          try {
            await registerFontFace(f.name, f.buf);
          } catch {
            // ignore corrupted font entry
          }
        }
      } catch {
        // ignore IndexedDB unavailability
      }

      if (!active) return;
      const draft = loadDraft();
      if (draft) {
        setSettings((prev) => {
          const merged = { ...prev, ...draft };
          if (merged.ttl === deriveTitleFromText(merged.txt)) {
            lastAutoRef.current = merged.ttl;
          }
          return merged;
        });
        setDraftMsg('আগের খসড়া ফিরিয়ে আনা হয়েছে ✓ (ছবি পুনরায় যোগ করতে হবে)');
      }
      hydratedRef.current = true;
      setFontRefreshTick((t) => t + 1);
    })();

    document.fonts.ready.then(() => {
      if (active) setFontRefreshTick((t) => t + 1);
    });

    return () => {
      active = false;
    };
  }, [registerFontFace]);

  const refreshLibrary = useCallback(async () => {
    try {
      const all = (await getLibraryPdfs()).sort((a, b) => b.ts - a.ts);
      setLibrary(all);
    } catch {
      setLibrary([]);
    }
    setProgressMap(getReadingProgress());
  }, []);

  useEffect(() => {
    refreshLibrary();
  }, [refreshLibrary]);

  useEffect(() => {
    if (activeTab === 'notes') {
      setNotesState(getNotes());
    } else if (activeTab === 'read' || activeTab === 'dashboard') {
      refreshLibrary();
      setNotesState(getNotes());
      setDashboardStats(getDashboardStats());
    }
  }, [activeTab, refreshLibrary]);

  const fontOptions: FontOption[] = useMemo(() => {
    void fontRefreshTick;
    const base: FontOption[] = BUILTIN_FONT_META.map((f) => ({
      name: f.name,
      label: f.label,
      installed: true,
      isLocal: false,
      category: f.category,
    }));
    const extra: FontOption[] = customFonts
      .filter((name) => !BUILTIN_FONT_META.some((bf) => bf.name === name))
      .map((name) => ({
        name,
        label: `${name} (আপনার ফাইল)`,
        installed: true,
        isLocal: false,
        category: 'custom',
      }));
    return [...base, ...extra];
  }, [customFonts, fontRefreshTick]);

  const handleChangeSetting = useCallback(
    <K extends keyof PdfSettings>(key: K, value: PdfSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const handleTextChange = useCallback((nextText: string) => {
    setSettings((prev) => {
      const shouldAutoTitle =
        !prev.ttl || prev.ttl === 'document' || prev.ttl === lastAutoRef.current;
      if (shouldAutoTitle) {
        const nextTitle = deriveTitleFromText(nextText);
        lastAutoRef.current = nextTitle;
        return { ...prev, txt: nextText, ttl: nextTitle };
      }
      return { ...prev, txt: nextText };
    });
  }, []);

  // Debounced draft auto-save (excludes password)
  const settingsWithoutPw = useMemo(() => {
    const { pw: _pw, ...rest } = settings;
    return rest;
  }, [settings]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    if (draftTimerRef.current) window.clearTimeout(draftTimerRef.current);
    draftTimerRef.current = window.setTimeout(() => {
      const ok = saveDraft(settings);
      setDraftMsg(ok ? 'খসড়া সংরক্ষিত ✓' : '');
    }, 800);
    return () => {
      if (draftTimerRef.current) window.clearTimeout(draftTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsWithoutPw]);

  const runPreview = useCallback(async () => {
    const tok = ++previewTokRef.current;
    try {
      const res = await buildPdfPages(settings, images);
      if (tok !== previewTokRef.current) return;
      if (res.tooManyPages) {
        setStatusMsg(
          `পেজ সংখ্যা অনেক বেশি (${res.tooManyPages}); লেখা বা ছবি কমান।`,
        );
        setPreviewPages([]);
        return;
      }
      setPreviewPages(res.pages.slice(0, 40));
      const tx = settings.txt.trim();
      const wc = tx ? tx.split(/\s+/).length : 0;
      setStatusMsg(
        res.pages.length
          ? `${res.pages.length} পেজ${
              res.pages.length > 40 ? ' (প্রিভিউয়ে প্রথম ৪০টি)' : ''
            } · ${wc} শব্দ · ${tx.length} অক্ষর`
          : 'লেখা বা ছবি যোগ করুন।',
      );
    } catch {
      // ignore transient render error
    }
  }, [settings, images]);

  // Debounced live preview
  useEffect(() => {
    if (!livePreview) return;
    if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    previewTimerRef.current = window.setTimeout(() => {
      runPreview();
    }, 600);
    return () => {
      if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsWithoutPw, images, livePreview]);

  const handleUploadFont = useCallback(
    async (file: File) => {
      const name = file.name.replace(/\.[^.]+$/, '').replace(/["\\]/g, '');
      const buf = await file.arrayBuffer();
      try {
        await registerFontFace(name, buf.slice(0));
      } catch {
        setStatusMsg('ফন্ট ফাইলটি পড়া যায়নি।');
        return;
      }
      try {
        await saveStoredFont(name, buf);
      } catch {
        // ignore storage error
      }
      setSettings((prev) => ({ ...prev, ff: name }));
      setFontRefreshTick((t) => t + 1);
      setStatusMsg(`${name} যোগ হয়েছে ✓`);
    },
    [registerFontFace],
  );

  const handleAddImages = useCallback(async (files: FileList) => {
    for (const f of Array.from(files)) {
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.src = url;
      try {
        await img.decode();
        const shrunk = await shrinkImage(img);
        setImages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: f.name,
            img: shrunk,
            url: shrunk.src,
            cap: '',
          },
        ]);
      } catch {
        setStatusMsg(`${f.name} পড়া যায়নি`);
      }
    }
  }, []);

  const handleMoveImage = useCallback((idx: number, dir: -1 | 1) => {
    setImages((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  }, []);

  const handleRotateImage = useCallback(
    async (idx: number) => {
      const target = images[idx];
      if (!target) return;
      const rotated = await rotateImage90(target);
      if (!rotated) return;
      setImages((prev) => prev.map((im, i) => (i === idx ? rotated : im)));
    },
    [images],
  );

  const handleRemoveImage = useCallback((idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const handleCaptionChange = useCallback((idx: number, cap: string) => {
    setImages((prev) => prev.map((im, i) => (i === idx ? { ...im, cap } : im)));
  }, []);

  const handleSaveNote = useCallback(() => {
    if (!settings.txt.trim()) {
      setStatusMsg('আগে কিছু লিখুন।');
      return;
    }
    const list = getNotes();
    const title = settings.ttl.trim() || 'untitled';
    const existing = list.find((n) => n.title === title);
    if (existing) {
      existing.text = settings.txt;
      existing.ts = Date.now();
    } else {
      list.unshift({
        id: Date.now(),
        title,
        text: settings.txt,
        ts: Date.now(),
      });
    }
    const ok = setNotes(list);
    setNotesState(list);
    setStatusMsg(
      ok
        ? 'সংরক্ষণ হয়েছে ✓'
        : 'সংরক্ষণ করা যায়নি (ব্রাউজার স্টোরেজ বন্ধ)।',
    );
  }, [settings.txt, settings.ttl]);

  const handleNewDoc = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      ttl: 'document',
      txt: '',
      hd: '',
      ft: '',
      wm: '',
      pw: '',
    }));
    lastAutoRef.current = 'document';
    setImages([]);
    setPreviewPages([]);
    clearDraft();
    setDraftMsg('নতুন ডকুমেন্ট শুরু হয়েছে');
    setStatusMsg('');
  }, []);

  const handleDownloadTxt = useCallback(() => {
    if (!settings.txt.trim()) {
      setStatusMsg('আগে কিছু লিখুন।');
      return;
    }
    triggerFileDownload(
      `${sanitizeFileName(settings.ttl)}.txt`,
      new Blob([settings.txt], { type: 'text/plain;charset=utf-8' }),
    );
    setStatusMsg('ফাইল তৈরি হয়েছে ✓');
  }, [settings.txt, settings.ttl]);

  const handleDownloadPdf = useCallback(async () => {
    setIsBusy(true);
    setStatusMsg('PDF তৈরি হচ্ছে...');
    try {
      const res = await buildPdfPages(settings, images);
      if (res.tooManyPages) {
        setStatusMsg(
          `পেজ সংখ্যা অনেক বেশি (${res.tooManyPages}); লেখা বা ছবি কমান।`,
        );
        return;
      }
      if (!res.pages.length) {
        setStatusMsg('লেখা বা ছবি যোগ করুন।');
        return;
      }
      const px = dataUrlPagesToPdfInputs(
        res.pages,
        Math.round(res.W * res.S),
        Math.round(res.H * res.S),
      );
      const out = makePdf(px, res.W, res.H, settings.pw);
      triggerFileDownload(`${sanitizeFileName(settings.ttl)}.pdf`, out);
      setDashboardStats(recordPdfActivity(sanitizeFileName(settings.ttl), px.length));
      setStatusMsg(
        `PDF তৈরি হয়েছে ✓ · ${px.length} পেজ · ${(out.length / 1048576).toFixed(
          2,
        )} MB${settings.pw ? ' · পাসওয়ার্ড সুরক্ষিত' : ''}`,
      );
    } finally {
      setIsBusy(false);
    }
  }, [settings, images]);

  const handlePrintPdf = useCallback(async () => {
    setIsBusy(true);
    setStatusMsg('প্রিন্টের জন্য প্রস্তুত হচ্ছে...');
    try {
      const res = await buildPdfPages(settings, images);
      if (res.tooManyPages) {
        setStatusMsg(
          `পেজ সংখ্যা অনেক বেশি (${res.tooManyPages}); লেখা বা ছবি কমান।`,
        );
        return;
      }
      if (!res.pages.length) {
        setStatusMsg('লেখা বা ছবি যোগ করুন।');
        return;
      }
      let st = document.getElementById('pst') as HTMLStyleElement | null;
      if (!st) {
        st = document.createElement('style');
        st.id = 'pst';
        document.head.append(st);
      }
      st.textContent = `@page{size:${res.W}pt ${res.H}pt;margin:0}@media print{body>*:not(#pa){display:none!important}#pa{display:block!important}#pa img{display:block;width:${res.W}pt;height:${res.H}pt;break-after:page;page-break-after:always}#pa img:last-child{break-after:auto;page-break-after:auto}}`;
      let pa = document.getElementById('pa');
      if (!pa) {
        pa = document.createElement('div');
        pa.id = 'pa';
        pa.style.display = 'none';
        document.body.append(pa);
      }
      pa.innerHTML = '';
      res.pages.forEach((p) => {
        const img = new Image();
        img.src = p;
        pa!.append(img);
      });
      await Promise.all(
        Array.from(pa.children).map((el) =>
          (el as HTMLImageElement).decode().catch(() => {}),
        ),
      );
      setDashboardStats(recordPdfActivity(sanitizeFileName(settings.ttl), res.pages.length));
      setStatusMsg('প্রিন্ট ডায়ালগ খুলছে...');
      window.print();
    } finally {
      setIsBusy(false);
    }
  }, [settings, images]);

  const handleReadGeneratedPdf = useCallback(async () => {
    setIsBusy(true);
    setStatusMsg('পড়ার জন্য PDF তৈরি হচ্ছে...');
    try {
      const res = await buildPdfPages(settings, images);
      if (!res.pages.length) {
        setStatusMsg('লেখা বা ছবি যোগ করুন।');
        return;
      }
      const px = dataUrlPagesToPdfInputs(
        res.pages,
        Math.round(res.W * res.S),
        Math.round(res.H * res.S),
      );
      const out = makePdf(px, res.W, res.H, settings.pw);
      setStatusMsg('');
      setReaderState({
        open: true,
        data: out.slice().buffer,
        name: `${sanitizeFileName(settings.ttl)}.pdf`,
        id: null,
      });
    } finally {
      setIsBusy(false);
    }
  }, [settings, images]);

  const handleConvertBijoyInEditor = useCallback(() => {
    const converted = bijoy2uni(settings.txt, {
      digits: true,
      custom: customBijoyMap,
    }).text;
    handleTextChange(converted);
  }, [settings.txt, customBijoyMap, handleTextChange]);

  const handleSelectLocalPdf = useCallback(
    async (file: File) => {
      setReaderMsg('পড়া হচ্ছে...');
      const buf = await file.arrayBuffer();
      const id = `${file.name}|${file.size}`;
      if (savePdfToBrowser && file.size <= 40 * 1048576) {
        try {
          await saveLibraryPdf({
            id,
            name: file.name,
            size: file.size,
            data: buf,
            ts: Date.now(),
          });
          await pruneLibraryPdfs();
        } catch {
          // ignore storage quota errors
        }
      }
      setReaderMsg('');
      setReaderState({ open: true, data: buf, name: file.name, id });
    },
    [savePdfToBrowser],
  );

  const handleOpenLibraryItem = useCallback(async (item: LibraryPdfItem) => {
    const updated = { ...item, ts: Date.now() };
    try {
      await saveLibraryPdf(updated);
    } catch {
      // ignore
    }
    setReaderState({
      open: true,
      data: item.data,
      name: item.name,
      id: item.id,
    });
  }, []);

  const handleDeleteLibraryItem = useCallback(
    async (id: string) => {
      await deleteLibraryPdf(id);
      refreshLibrary();
    },
    [refreshLibrary],
  );

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'অ্যাবাউট', icon: LayoutDashboard },
    { id: 'create', label: 'PDF তৈরি', icon: FileEdit },
    { id: 'notes', label: 'সংরক্ষিত', icon: Bookmark },
    { id: 'bijoy', label: 'বিজয়', icon: Languages },
    { id: 'read', label: 'পড়ুন', icon: BookOpen },
  ];

  return (
    <div className="min-h-dvh bg-[var(--app-canvas-bg)] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Compact Sticky Top App Bar (52px) */}
      <header className="sticky top-0 z-30 h-13 px-4 bg-[var(--app-canvas-bg)]/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 pt-safe">
        <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-teal-700 dark:bg-teal-500 text-white dark:text-slate-950 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <h1 className="text-base font-bold tracking-tight truncate">
              PDF মেকার
            </h1>
          </div>

          {/* Desktop Inline Tabs */}
          <nav
            className="hidden lg:flex items-center gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            aria-label="প্রধান নেভিগেশন"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setThemeSheetOpen(true)}
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-teal-700 dark:text-teal-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
              aria-label="কালার থিম"
              title="কালার থিম"
            >
              <Palette className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
              aria-label={darkMode ? 'হালকা থিম' : 'অন্ধকার থিম'}
            >
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Viewport Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-5 pt-4 pb-24 lg:pb-10">
        {activeTab === 'dashboard' && (
          <DashboardView
            stats={dashboardStats}
            settings={settings}
            images={images}
            notes={notes}
            library={library}
            progressMap={progressMap}
            customFontsCount={customFonts.length}
            onNavigate={setActiveTab}
            onOpenNote={(note) => {
              lastAutoRef.current = note.title;
              setSettings((prev) => ({
                ...prev,
                ttl: note.title,
                txt: note.text,
              }));
              setActiveTab('create');
            }}
            onOpenLibraryItem={handleOpenLibraryItem}
          />
        )}

        {activeTab === 'create' && (
          <EditorView
            settings={settings}
            onChangeSetting={handleChangeSetting}
            onTextChange={handleTextChange}
            images={images}
            onAddImages={handleAddImages}
            onMoveImage={handleMoveImage}
            onRotateImage={handleRotateImage}
            onRemoveImage={handleRemoveImage}
            onCaptionChange={handleCaptionChange}
            fontOptions={fontOptions}
            onUploadFont={handleUploadFont}
            onSaveNote={handleSaveNote}
            onNewDoc={handleNewDoc}
            onDownloadTxt={handleDownloadTxt}
            onConvertBijoyInEditor={handleConvertBijoyInEditor}
            livePreview={livePreview}
            onToggleLivePreview={(val) => {
              setLivePreview(val);
              if (val) runPreview();
            }}
            previewPages={previewPages}
            onRefreshPreview={runPreview}
            onDownloadPdf={handleDownloadPdf}
            onPrintPdf={handlePrintPdf}
            onReadPdf={handleReadGeneratedPdf}
            statusMsg={statusMsg}
            draftMsg={draftMsg}
            isBusy={isBusy}
          />
        )}

        {activeTab === 'notes' && (
          <NotesView
            notes={notes}
            onOpenNote={(note) => {
              lastAutoRef.current = note.title;
              setSettings((prev) => ({
                ...prev,
                ttl: note.title,
                txt: note.text,
              }));
              setActiveTab('create');
            }}
            onDeleteNote={(id) => {
              const next = notes.filter((n) => n.id !== id);
              setNotes(next);
              setNotesState(next);
            }}
          />
        )}

        {activeTab === 'bijoy' && (
          <BijoyView
            customMap={customBijoyMap}
            onChangeCustomMap={(val) => {
              setCustomBijoyMap(val);
              saveCustomBijoyMap(val);
            }}
            onSendToEditor={(text) => {
              const merged = settings.txt.trim()
                ? `${settings.txt.replace(/\s*$/, '')}\n${text}`
                : text;
              handleTextChange(merged);
              setActiveTab('create');
            }}
          />
        )}

        {activeTab === 'read' && (
          <LibraryView
            library={library}
            progressMap={progressMap}
            saveToBrowser={savePdfToBrowser}
            onToggleSaveToBrowser={setSavePdfToBrowser}
            onSelectLocalPdf={handleSelectLocalPdf}
            onOpenLibraryItem={handleOpenLibraryItem}
            onDeleteLibraryItem={handleDeleteLibraryItem}
            readerMsg={readerMsg}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (64px) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        aria-label="মোবাইল নেভিগেশন"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-[22px] h-[22px]" />
                <span className="text-[11px] font-semibold tracking-tight leading-none mt-0.5">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Fullscreen Offline PDF Reader Modal */}
      <PdfReaderModal
        open={readerState.open}
        pdfData={readerState.data}
        pdfName={readerState.name}
        pdfId={readerState.id}
        onClose={() => {
          setReaderState({ open: false, data: null, name: '', id: null });
          if (activeTab === 'read') refreshLibrary();
        }}
      />

      {/* Color Theme & Surface Mode Bottom Sheet */}
      <ThemeSheet
        open={themeSheetOpen}
        onClose={() => setThemeSheetOpen(false)}
        accentTheme={accentTheme}
        onChangeAccent={setAccentTheme}
        surfaceMode={surfaceMode}
        onChangeSurface={setSurfaceMode}
        darkMode={darkMode}
        onToggleDarkMode={setDarkMode}
      />
    </div>
  );
}
