import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Moon, Plus, Search, Sun, X } from 'lucide-react';
import {
  loadPdfJs,
  makePdfWorker,
  type PdfDocumentProxy,
  type PdfRenderTask,
} from '../lib/pdfReader';
import {
  getReaderNightMode,
  getReadingProgress,
  saveReadingProgress,
  setReaderNightMode,
} from '../lib/storage';

interface PageWrapperEl extends HTMLDivElement {
  _n?: number;
  _on?: boolean;
  _t?: number;
  _task?: PdfRenderTask | null;
}

interface PdfReaderModalProps {
  open: boolean;
  pdfData: ArrayBuffer | null;
  pdfName: string;
  pdfId: string | null;
  onClose: () => void;
}

interface SearchHit {
  page: number;
  snippet: string;
}

export function PdfReaderModal({
  open,
  pdfData,
  pdfName,
  pdfId,
  onClose,
}: PdfReaderModalProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const pagesHostRef = useRef<HTMLDivElement>(null);

  const docRef = useRef<PdfDocumentProxy | null>(null);
  const pwWorkerRef = useRef<{ destroy: () => void } | null>(null);
  const rawWorkerRef = useRef<Worker | null>(null);
  const wrappersRef = useRef<PageWrapperEl[]>([]);
  const ioRef = useRef<IntersectionObserver | null>(null);
  const zoomRef = useRef(1);
  const scaleRef = useRef(1);
  const keyRef = useRef<string | null>(null);
  const textCacheRef = useRef<Record<number, string>>({});
  const searchGenRef = useRef(0);
  const pinchDistRef = useRef(0);
  const pinchFactorRef = useRef(1);
  const passwordCbRef = useRef<((pw: string) => void) | null>(null);

  const [numPages, setNumPages] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [nightMode, setNightMode] = useState(getReaderNightMode);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMsg, setSearchMsg] = useState('');
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [pwPrompt, setPwPrompt] = useState<{ open: boolean; msg: string }>({
    open: false,
    msg: '',
  });
  const [pwValue, setPwValue] = useState('');
  const [loadStatus, setLoadStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const curPage = useCallback((): number => {
    const sc = scrollerRef.current;
    const w = wrappersRef.current;
    if (!sc || !w.length) return 1;
    const t = sc.scrollTop + sc.clientHeight / 3;
    let lo = 0;
    let hi = w.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (w[m].offsetTop <= t) lo = m;
      else hi = m - 1;
    }
    return lo + 1;
  }, []);

  const persistProgress = useCallback(() => {
    if (!keyRef.current || !docRef.current) return;
    saveReadingProgress(keyRef.current, curPage(), zoomRef.current);
  }, [curPage]);

  const goPage = useCallback((n: number) => {
    const w = wrappersRef.current;
    const sc = scrollerRef.current;
    if (!w.length || !sc) return;
    const clamped = Math.max(1, Math.min(w.length, n | 0));
    if (w[clamped - 1]) {
      sc.scrollTop = w[clamped - 1].offsetTop - 8;
      setPageInput(String(clamped));
    }
  }, []);

  const unrenderPage = (w: PageWrapperEl) => {
    w._on = false;
    w._t = (w._t || 0) + 1;
    try {
      w._task?.cancel();
    } catch {
      // ignore
    }
    const c = w.firstChild as HTMLCanvasElement | null;
    if (c && c.tagName === 'CANVAS') c.width = 0;
    w.innerHTML = `<span class="text-slate-400 text-sm font-medium">${w._n}</span>`;
  };

  const renderPage = useCallback(async (w: PageWrapperEl) => {
    if (w._on || !docRef.current || !w._n) return;
    w._on = true;
    const tok = (w._t = (w._t || 0) + 1);
    try {
      const pg = await docRef.current.getPage(w._n);
      const vp = pg.getViewport({ scale: scaleRef.current });
      if (w._t !== tok) return;
      w.style.width = `${vp.width}px`;
      w.style.height = `${vp.height}px`;
      const k =
        Math.min(
          Math.min(window.devicePixelRatio || 1, 2),
          Math.sqrt(5e6 / (vp.width * vp.height)),
        ) || 1;
      const c = document.createElement('canvas');
      c.width = Math.floor(vp.width * k);
      c.height = Math.floor(vp.height * k);
      c.style.width = `${vp.width}px`;
      c.style.height = `${vp.height}px`;
      const t = pg.render({
        canvas: c,
        viewport: vp,
        transform: [k, 0, 0, k, 0, 0],
      });
      w._task = t;
      await t.promise;
      if (w._t !== tok) {
        c.width = 0;
        return;
      }
      w.innerHTML = '';
      w.append(c);
    } catch {
      if (w._t === tok) w._on = false;
    }
  }, []);

  const layoutPages = useCallback(
    async (keepPos: boolean) => {
      const sc = scrollerRef.current;
      const doc = docRef.current;
      if (!sc || !doc) return;

      let pos: { p: number; f: number } | null = null;
      if (keepPos && wrappersRef.current.length) {
        const p = curPage();
        const w = wrappersRef.current[p - 1];
        if (w) {
          pos = {
            p,
            f: (sc.scrollTop - w.offsetTop) / Math.max(1, w.offsetHeight),
          };
        }
      }

      const v1 = (await doc.getPage(1)).getViewport({ scale: 1 });
      scaleRef.current = Math.max(0.2, ((sc.clientWidth - 16) / v1.width) * zoomRef.current);
      const W = v1.width * scaleRef.current;
      const H = v1.height * scaleRef.current;

      wrappersRef.current.forEach((w) => {
        ioRef.current?.unobserve(w);
        w.style.width = `${W}px`;
        w.style.height = `${H}px`;
        unrenderPage(w);
      });

      if (pos && wrappersRef.current[pos.p - 1]) {
        const w = wrappersRef.current[pos.p - 1];
        sc.scrollTop = w.offsetTop + pos.f * w.offsetHeight;
      }

      wrappersRef.current.forEach((w) => ioRef.current?.observe(w));
    },
    [curPage],
  );

  const zoomBy = useCallback(
    (factor: number) => {
      if (!docRef.current) return;
      zoomRef.current = Math.min(4, Math.max(0.5, zoomRef.current * factor));
      layoutPages(true);
      persistProgress();
    },
    [layoutPages, persistProgress],
  );

  const cleanupReader = useCallback(() => {
    persistProgress();
    if (ioRef.current) {
      ioRef.current.disconnect();
      ioRef.current = null;
    }
    wrappersRef.current.forEach((w) => {
      try {
        w._task?.cancel();
      } catch {
        // ignore
      }
    });
    const d = docRef.current;
    const pw = pwWorkerRef.current;
    const wk = rawWorkerRef.current;
    docRef.current = null;
    pwWorkerRef.current = null;
    rawWorkerRef.current = null;
    if (d || pw || wk) {
      (async () => {
        try {
          if (d) await d.destroy();
        } catch {
          // ignore
        }
        try {
          if (pw) pw.destroy();
        } catch {
          // ignore
        }
        try {
          if (wk) wk.terminate();
        } catch {
          // ignore
        }
      })();
    }
    wrappersRef.current = [];
    if (pagesHostRef.current) pagesHostRef.current.innerHTML = '';
  }, [persistProgress]);

  useEffect(() => {
    if (!open || !pdfData) return;

    let cancelled = false;
    setLoadStatus('loading');
    setErrorMsg('');
    setShowSearch(false);
    setSearchHits([]);
    setSearchMsg('');
    setPwPrompt({ open: false, msg: '' });
    setPwValue('');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    (async () => {
      try {
        const lib = await loadPdfJs();
        const tryLoad = async (useWorker: boolean) => {
          const workerRes = useWorker ? await makePdfWorker(lib) : null;
          pwWorkerRef.current = workerRes?.pw || null;
          rawWorkerRef.current = workerRes?.w || null;
          const params: { data: Uint8Array; worker?: unknown } = {
            data: new Uint8Array(pdfData.slice(0)),
          };
          if (workerRes?.pw) params.worker = workerRes.pw;
          const task = lib.getDocument(params);
          task.onPassword = (cb, reason) => {
            passwordCbRef.current = cb;
            setPwPrompt({
              open: true,
              msg:
                reason === 2
                  ? 'ভুল পাসওয়ার্ড, আবার দিন'
                  : 'এই PDF পাসওয়ার্ড দিয়ে সুরক্ষিত',
            });
          };
          return task.promise;
        };

        const dec = new TextDecoder('latin1');
        const head = dec.decode(new Uint8Array(pdfData, 0, Math.min(pdfData.byteLength, 8192)));
        const tail = dec.decode(
          new Uint8Array(pdfData, Math.max(0, pdfData.byteLength - 8192)),
        );
        const encd = /\/Encrypt/.test(head + tail);

        let loadedDoc: PdfDocumentProxy;
        try {
          loadedDoc = await tryLoad(!encd);
        } catch (err) {
          if (/InvalidPDF|MissingPDF/.test(String((err as Error)?.name || ''))) {
            throw err;
          }
          try {
            pwWorkerRef.current?.destroy();
          } catch {
            // ignore
          }
          try {
            rawWorkerRef.current?.terminate();
          } catch {
            // ignore
          }
          pwWorkerRef.current = null;
          rawWorkerRef.current = null;
          setPwPrompt({ open: false, msg: '' });
          loadedDoc = await tryLoad(false);
        }

        if (cancelled) {
          await loadedDoc.destroy();
          return;
        }

        docRef.current = loadedDoc;
        keyRef.current = pdfId;
        textCacheRef.current = {};
        searchGenRef.current += 1;

        const saved = (pdfId && getReadingProgress()[pdfId]) || { p: 1, z: 1 };
        zoomRef.current = saved.z || 1;
        const n = loadedDoc.numPages;
        setNumPages(n);

        const host = pagesHostRef.current;
        const sc = scrollerRef.current;
        if (!host || !sc) return;

        host.innerHTML = '';
        wrappersRef.current = [];
        ioRef.current = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              const target = entry.target as PageWrapperEl;
              if (entry.isIntersecting) renderPage(target);
              else unrenderPage(target);
            });
          },
          { root: sc, rootMargin: '120% 0px' },
        );

        for (let i = 1; i <= n; i++) {
          const w = document.createElement('div') as PageWrapperEl;
          w.className =
            'bg-white shadow-xl flex items-center justify-center overflow-hidden mx-auto';
          w._n = i;
          w.innerHTML = `<span class="text-slate-400 text-sm font-medium">${i}</span>`;
          host.append(w);
          wrappersRef.current.push(w);
        }

        setLoadStatus('ready');
        await layoutPages(false);
        goPage(saved.p || 1);
        setPageInput(String(saved.p || 1));
      } catch (e) {
        if (!cancelled) {
          setLoadStatus('error');
          setErrorMsg(String((e as Error)?.message || e));
        }
      }
    })();

    return () => {
      cancelled = true;
      document.body.style.overflow = prevOverflow;
      cleanupReader();
    };
  }, [open, pdfData, pdfId, cleanupReader, goPage, layoutPages, renderPage]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (docRef.current) layoutPages(true);
      }, 300);
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      window.clearTimeout(resizeTimer);
    };
  }, [open, onClose, layoutPages]);

  const handleScroll = () => {
    if (!wrappersRef.current.length) return;
    const p = curPage();
    setPageInput((prev) => (prev === String(p) ? prev : String(p)));
    persistProgress();
  };

  const handleSearch = async () => {
    const q = searchQuery.trim().toLowerCase();
    const doc = docRef.current;
    setSearchHits([]);
    if (!q || !doc) return;
    const myGen = ++searchGenRef.current;
    const hits: SearchHit[] = [];

    for (let i = 1; i <= doc.numPages && hits.length < 60; i++) {
      if (myGen !== searchGenRef.current || !docRef.current) return;
      let t = textCacheRef.current[i];
      if (t === undefined) {
        const pg = await doc.getPage(i);
        const tc = await pg.getTextContent();
        t = textCacheRef.current[i] = tc.items.map((x) => x.str || '').join(' ');
      }
      const k = t.toLowerCase().indexOf(q);
      if (k >= 0) {
        hits.push({
          page: i,
          snippet: `…${t.slice(Math.max(0, k - 25), k + 40)}…`,
        });
        setSearchHits([...hits]);
      }
      if (i % 10 === 0) {
        setSearchMsg(`${i}/${doc.numPages} পেজ খোঁজা হচ্ছে...`);
      }
    }

    setSearchMsg(
      hits.length
        ? `${hits.length}টি পেজে পাওয়া গেছে`
        : 'কিছু পাওয়া যায়নি (স্ক্যান করা PDF-এর লেখা খোঁজা যায় না)',
    );
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#1a1a1a] text-slate-100 flex flex-col">
      {/* Compact Top Reader Bar */}
      <header className="h-13 px-2 sm:px-3 bg-[#111317] border-b border-white/10 flex items-center gap-1.5 shrink-0 pt-safe">
        <button
          type="button"
          onClick={onClose}
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-200 hover:bg-white/10"
          aria-label="রিডার বন্ধ করুন"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex-1 min-w-0 flex items-center gap-1.5">
          <span className="hidden sm:inline text-xs font-medium text-slate-400 truncate max-w-[160px] mr-1">
            {pdfName}
          </span>
          <input
            type="number"
            min={1}
            max={numPages}
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            onBlur={() => goPage(Number(pageInput) || 1)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') goPage(Number(pageInput) || 1);
            }}
            aria-label="পেজ নম্বর"
            className="w-14 h-9 px-2 rounded-lg bg-white/10 border border-white/15 text-center text-sm font-semibold text-white focus:outline-none focus:border-teal-400"
          />
          <span className="text-xs text-slate-400 whitespace-nowrap">/ {numPages}</span>
        </div>

        <button
          type="button"
          onClick={() => zoomBy(0.8)}
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-white/10"
          aria-label="জুম কমান"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(1.25)}
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-white/10"
          aria-label="জুম বাড়ান"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            const next = !nightMode;
            setNightMode(next);
            setReaderNightMode(next);
          }}
          className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center ${
            nightMode ? 'bg-teal-500/20 text-teal-300' : 'hover:bg-white/10'
          }`}
          aria-label="রাত্রি মোড"
        >
          {nightMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setShowSearch((v) => !v)}
          className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center ${
            showSearch ? 'bg-teal-500/20 text-teal-300' : 'hover:bg-white/10'
          }`}
          aria-label="PDF-এ খুঁজুন"
        >
          <Search className="w-4 h-4" />
        </button>
      </header>

      {/* Encrypted PDF Password Box */}
      {pwPrompt.open && (
        <div className="p-4 bg-slate-900 border-b border-white/10 space-y-2.5">
          <p className="text-xs font-medium text-amber-300">{pwPrompt.msg}</p>
          <div className="flex gap-2">
            <input
              type="password"
              value={pwValue}
              onChange={(e) => setPwValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && passwordCbRef.current) {
                  setPwPrompt({ open: false, msg: '' });
                  passwordCbRef.current(pwValue);
                  setPwValue('');
                }
              }}
              placeholder="পাসওয়ার্ড লিখুন"
              className="flex-1 h-11 px-3 rounded-xl bg-white/10 border border-white/20 text-sm text-white focus:outline-none focus:border-teal-400"
            />
            <button
              type="button"
              onClick={() => {
                if (!passwordCbRef.current) return;
                setPwPrompt({ open: false, msg: '' });
                passwordCbRef.current(pwValue);
                setPwValue('');
              }}
              className="min-h-[44px] px-4 rounded-xl bg-teal-500 text-slate-950 text-sm font-semibold"
            >
              খুলুন
            </button>
          </div>
        </div>
      )}

      {/* Search Drawer */}
      {showSearch && (
        <div className="p-3 bg-[#17191e] border-b border-white/10 max-h-[45vh] overflow-y-auto space-y-2.5">
          <div className="flex gap-2">
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSearch();
              }}
              placeholder="PDF-এর ভেতরে খুঁজুন..."
              className="flex-1 h-11 px-3.5 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-teal-400"
            />
            <button
              type="button"
              onClick={handleSearch}
              className="min-h-[44px] px-4 rounded-xl bg-teal-500 text-slate-950 text-sm font-semibold whitespace-nowrap"
            >
              খুঁজুন
            </button>
          </div>
          {searchMsg && <p className="text-xs text-slate-400">{searchMsg}</p>}
          {searchHits.length > 0 && (
            <div className="space-y-1.5">
              {searchHits.map((hit, idx) => (
                <button
                  key={`${hit.page}-${idx}`}
                  type="button"
                  onClick={() => {
                    goPage(hit.page);
                    setShowSearch(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-200 transition-colors"
                >
                  <span className="font-semibold text-teal-300">পেজ {hit.page}:</span>{' '}
                  {hit.snippet}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Scrollable Page Viewport */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        onTouchStart={(e) => {
          if (e.touches.length === 2) {
            pinchDistRef.current = Math.hypot(
              e.touches[0].clientX - e.touches[1].clientX,
              e.touches[0].clientY - e.touches[1].clientY,
            );
          }
        }}
        onTouchMove={(e) => {
          if (e.touches.length === 2 && pinchDistRef.current && pagesHostRef.current) {
            e.preventDefault();
            const d = Math.hypot(
              e.touches[0].clientX - e.touches[1].clientX,
              e.touches[0].clientY - e.touches[1].clientY,
            );
            const f = d / pinchDistRef.current;
            pinchFactorRef.current = f;
            pagesHostRef.current.style.transformOrigin = '50% 0';
            pagesHostRef.current.style.transform = `scale(${f})`;
          }
        }}
        onTouchEnd={(e) => {
          if (pinchDistRef.current && e.touches.length < 2) {
            const f = pinchFactorRef.current;
            pinchDistRef.current = 0;
            pinchFactorRef.current = 1;
            if (pagesHostRef.current) pagesHostRef.current.style.transform = '';
            if (Math.abs(f - 1) > 0.05) zoomBy(f);
          }
        }}
        className={`flex-1 overflow-auto p-2 sm:p-4 ${
          nightMode ? 'reader-night bg-[#0b0c0e]' : 'bg-[#2b2d32]'
        }`}
      >
        {loadStatus === 'loading' && (
          <p className="text-center text-sm text-slate-300 py-12">লোড হচ্ছে...</p>
        )}
        {loadStatus === 'error' && (
          <p className="text-center text-sm text-rose-300 py-12">
            PDF খোলা যায়নি: {errorMsg}
          </p>
        )}
        <div ref={pagesHostRef} className="space-y-3 pb-10" />
      </div>
    </div>
  );
}
