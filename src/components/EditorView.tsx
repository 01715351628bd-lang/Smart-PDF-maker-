import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  FilePlus2,
  FileText,
  HelpCircle,
  ImagePlus,
  Italic,
  LayoutGrid,
  List,
  Lock,
  Palette,
  Printer,
  RefreshCw,
  RotateCw,
  Save,
  Scissors,
  SlidersHorizontal,
  Square,
  Table,
  Trash2,
  Type,
  Underline,
  X,
} from 'lucide-react';
import type { FontOption, PdfImageItem, PdfSettings } from '../types';
import { looksBijoy } from '../lib/bijoy';
import { SettingsSheets, type SheetType } from './SettingsSheets';

interface EditorViewProps {
  settings: PdfSettings;
  onChangeSetting: <K extends keyof PdfSettings>(key: K, value: PdfSettings[K]) => void;
  onTextChange: (nextText: string) => void;
  images: PdfImageItem[];
  onAddImages: (files: FileList) => void;
  onMoveImage: (index: number, dir: -1 | 1) => void;
  onRotateImage: (index: number) => void;
  onRemoveImage: (index: number) => void;
  onCaptionChange: (index: number, cap: string) => void;
  fontOptions: FontOption[];
  onUploadFont: (file: File) => void;
  onSaveNote: () => void;
  onNewDoc: () => void;
  onDownloadTxt: () => void;
  onConvertBijoyInEditor: () => void;
  livePreview: boolean;
  onToggleLivePreview: (val: boolean) => void;
  previewPages: string[];
  onRefreshPreview: () => void;
  onDownloadPdf: () => void;
  onPrintPdf: () => void;
  onReadPdf: () => void;
  statusMsg: string;
  draftMsg: string;
  isBusy: boolean;
}

const BORDER_LABELS: Record<string, string> = {
  none: 'নেই',
  single: 'সরল লাইন',
  double: 'ডাবল',
  thickthin: 'মোটা-চিকন',
  dashed: 'ড্যাশ',
  dotted: 'ডট',
  round: 'গোল কোণা',
  corner: 'কোণা ব্র্যাকেট',
  ornate: 'অলংকৃত',
  shadow: 'শ্যাডো বক্স',
};

export function EditorView({
  settings,
  onChangeSetting,
  onTextChange,
  images,
  onAddImages,
  onMoveImage,
  onRotateImage,
  onRemoveImage,
  onCaptionChange,
  fontOptions,
  onUploadFont,
  onSaveNote,
  onNewDoc,
  onDownloadTxt,
  onConvertBijoyInEditor,
  livePreview,
  onToggleLivePreview,
  previewPages,
  onRefreshPreview,
  onDownloadPdf,
  onPrintPdf,
  onReadPdf,
  statusMsg,
  draftMsg,
  isBusy,
}: EditorViewProps) {
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileImgRef = useRef<HTMLInputElement>(null);
  const [activeSheet, setActiveSheet] = useState<SheetType>(null);
  const [inlineColor, setInlineColor] = useState('#c00000');
  const [showSyntaxHelp, setShowSyntaxHelp] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [zoomedPage, setZoomedPage] = useState<number | null>(null);
  const newTimerRef = useRef<number | null>(null);

  const showBijoyBanner = looksBijoy(settings.txt);
  const wordCount = settings.txt.trim() ? settings.txt.trim().split(/\s+/).length : 0;
  const charCount = settings.txt.length;

  const applyEdit = (
    fn: (val: string, s: number, e: number) => { v: string; s: number; e: number },
  ) => {
    const ta = taRef.current;
    if (!ta) return;
    const o = ta.value;
    const s = ta.selectionStart ?? o.length;
    const e = ta.selectionEnd ?? o.length;
    const r = fn(o, s, e);
    const n = r.v;

    let a = 0;
    while (a < o.length && a < n.length && o[a] === n[a]) a++;
    let b = 0;
    while (
      b < o.length - a &&
      b < n.length - a &&
      o[o.length - 1 - b] === n[n.length - 1 - b]
    ) {
      b++;
    }

    ta.focus();
    ta.setSelectionRange(a, o.length - b);
    let ok = false;
    try {
      ok = document.execCommand('insertText', false, n.slice(a, n.length - b));
    } catch {
      ok = false;
    }
    if (!ok || ta.value !== n) {
      onTextChange(n);
    } else {
      onTextChange(ta.value);
    }
    requestAnimationFrame(() => {
      if (taRef.current) {
        taRef.current.focus();
        taRef.current.setSelectionRange(r.s, r.e);
      }
    });
  };

  const toggleMark = (k: string) => {
    applyEdit((v, s, e) => ({
      v: v.slice(0, s) + k + v.slice(s, e) + k + v.slice(e),
      s: s + k.length,
      e: e + k.length,
    }));
  };

  const applyLineOp = (
    fn: (cur: { al: string; hd: number; bl: boolean }) => {
      al: string;
      hd: number;
      bl: boolean;
    },
  ) => {
    applyEdit((v, s) => {
      const a = s ? v.lastIndexOf('\n', s - 1) + 1 : 0;
      let b = v.indexOf('\n', s);
      if (b < 0) b = v.length;
      let l = v.slice(a, b);
      let al = '';
      let hd = 0;
      let bl = false;
      let mt: RegExpExecArray | null = null;
      if ((mt = /^\^([lcrj]) /.exec(l))) {
        al = mt[1];
        l = l.slice(3);
      }
      if ((mt = /^(#{1,3}) /.exec(l))) {
        hd = mt[1].length;
        l = l.slice(hd + 1);
      } else if (l.startsWith('- ')) {
        bl = true;
        l = l.slice(2);
      }
      const o = fn({ al, hd, bl });
      const n =
        (o.al && o.al !== 'l' ? '^' + o.al + ' ' : '') +
        (o.hd ? '#'.repeat(o.hd) + ' ' : o.bl ? '- ' : '') +
        l;
      return {
        v: v.slice(0, a) + n + v.slice(b),
        s: a + n.length,
        e: a + n.length,
      };
    });
  };

  const handleNewClick = () => {
    if (!confirmNew) {
      setConfirmNew(true);
      if (newTimerRef.current) window.clearTimeout(newTimerRef.current);
      newTimerRef.current = window.setTimeout(() => setConfirmNew(false), 3000);
      return;
    }
    if (newTimerRef.current) window.clearTimeout(newTimerRef.current);
    setConfirmNew(false);
    onNewDoc();
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'b') {
      e.preventDefault();
      toggleMark('**');
    } else if (k === 'i') {
      e.preventDefault();
      toggleMark('*');
    } else if (k === 'u') {
      e.preventDefault();
      toggleMark('__');
    } else if (k === 's') {
      e.preventDefault();
      onSaveNote();
    } else if (k === 'enter') {
      e.preventDefault();
      onDownloadPdf();
    }
  };

  const toolBtnCls =
    'min-w-[44px] h-11 px-2.5 flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:bg-slate-200 dark:active:bg-slate-700 text-sm font-semibold transition-colors shrink-0';

  return (
    <div className="lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start space-y-4 lg:space-y-0">
      {/* Left/Main Composer Column */}
      <div className="lg:col-span-7 space-y-4">
        {/* Document Composer Surface */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          {/* File Name & Quick File Actions */}
          <div className="px-4 pt-3.5 pb-3 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="flex-1 min-w-0">
              <label
                htmlFor="doc-title"
                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
              >
                ফাইলের নাম
              </label>
              <input
                id="doc-title"
                type="text"
                value={settings.ttl}
                onChange={(e) => onChangeSetting('ttl', e.target.value)}
                placeholder="document"
                className="w-full h-9 bg-transparent text-base font-semibold text-slate-900 dark:text-white focus:outline-none placeholder:text-slate-400"
              />
            </div>
            <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={onSaveNote}
                className="min-h-[44px] px-3 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-transform"
              >
                <Save className="w-4 h-4" />
                সংরক্ষণ
              </button>
              <button
                type="button"
                onClick={onDownloadTxt}
                className="min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-transform"
                title=".txt ডাউনলোড"
              >
                <FileDown className="w-4 h-4" />
                .txt
              </button>
              <button
                type="button"
                onClick={handleNewClick}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-colors ${
                  confirmNew
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-rose-700 dark:text-rose-400'
                }`}
              >
                <FilePlus2 className="w-4 h-4" />
                {confirmNew ? 'নিশ্চিত?' : 'নতুন'}
              </button>
            </div>
          </div>

          {/* Formatting Toolbar */}
          <div
            className="px-2 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-0.5 overflow-x-auto no-scrollbar bg-slate-50/70 dark:bg-slate-900/60"
            onMouseDown={(e) => {
              if ((e.target as HTMLElement).tagName !== 'INPUT') e.preventDefault();
            }}
          >
            <button
              type="button"
              onClick={() => toggleMark('**')}
              className={toolBtnCls}
              title="বোল্ড (**)"
              aria-label="বোল্ড"
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => toggleMark('*')}
              className={toolBtnCls}
              title="ইটালিক (*)"
              aria-label="ইটালিক"
            >
              <Italic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => toggleMark('__')}
              className={toolBtnCls}
              title="আন্ডারলাইন (__)"
              aria-label="আন্ডারলাইন"
            >
              <Underline className="w-4 h-4" />
            </button>
            <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1 shrink-0" />
            <button
              type="button"
              onClick={() =>
                applyLineOp((o) => ({ ...o, hd: o.hd === 1 ? 0 : 1, bl: false }))
              }
              className={toolBtnCls}
              title="শিরোনাম ১"
            >
              H1
            </button>
            <button
              type="button"
              onClick={() =>
                applyLineOp((o) => ({ ...o, hd: o.hd === 2 ? 0 : 2, bl: false }))
              }
              className={toolBtnCls}
              title="শিরোনাম ২"
            >
              H2
            </button>
            <button
              type="button"
              onClick={() =>
                applyLineOp((o) => ({ ...o, hd: o.hd === 3 ? 0 : 3, bl: false }))
              }
              className={toolBtnCls}
              title="শিরোনাম ৩"
            >
              H3
            </button>
            <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1 shrink-0" />
            <button
              type="button"
              onClick={() => applyLineOp((o) => ({ ...o, al: 'l' }))}
              className={toolBtnCls}
              title="বামে"
              aria-label="বামে"
            >
              <AlignLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => applyLineOp((o) => ({ ...o, al: 'c' }))}
              className={toolBtnCls}
              title="মাঝে"
              aria-label="মাঝে"
            >
              <AlignCenter className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => applyLineOp((o) => ({ ...o, al: 'r' }))}
              className={toolBtnCls}
              title="ডানে"
              aria-label="ডানে"
            >
              <AlignRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => applyLineOp((o) => ({ ...o, al: 'j' }))}
              className={toolBtnCls}
              title="জাস্টিফাই"
              aria-label="জাস্টিফাই"
            >
              <AlignJustify className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => applyLineOp((o) => ({ ...o, bl: !o.bl, hd: 0 }))}
              className={toolBtnCls}
              title="বুলেট তালিকা"
              aria-label="বুলেট তালিকা"
            >
              <List className="w-4 h-4" />
            </button>
            <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1 shrink-0" />
            <div className="flex items-center gap-1 shrink-0 px-1">
              <input
                type="color"
                value={inlineColor}
                onChange={(e) => setInlineColor(e.target.value)}
                title="লেখার রং বাছুন"
                className="w-8 h-8 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer"
              />
              <button
                type="button"
                onClick={() =>
                  applyEdit((v, s, e) => {
                    const o = `{${inlineColor}|`;
                    return {
                      v: v.slice(0, s) + o + v.slice(s, e) + '}' + v.slice(e),
                      s: s + o.length,
                      e: e + o.length,
                    };
                  })
                }
                className={toolBtnCls}
                title="রং প্রয়োগ করুন"
                aria-label="রং প্রয়োগ করুন"
              >
                <Palette className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                applyEdit((v, s) => {
                  const T = '\n| ক | খ | গ |\n|---|---|---|\n| ১ | ২ | ৩ |\n| ৪ | ৫ | ৬ |\n';
                  return {
                    v: v.slice(0, s) + T + v.slice(s),
                    s: s + T.length,
                    e: s + T.length,
                  };
                })
              }
              className={toolBtnCls}
              title="টেবিল যোগ"
              aria-label="টেবিল যোগ"
            >
              <Table className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                applyEdit((v, s) => {
                  const T = '\n<<pb>>\n';
                  return {
                    v: v.slice(0, s) + T + v.slice(s),
                    s: s + T.length,
                    e: s + T.length,
                  };
                })
              }
              className={toolBtnCls}
              title="পেজ ব্রেক"
              aria-label="পেজ ব্রেক"
            >
              <Scissors className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowSyntaxHelp((v) => !v)}
              className={`${toolBtnCls} ${
                showSyntaxHelp ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300' : ''
              }`}
              title="ফরম্যাটিং নির্দেশিকা"
              aria-label="ফরম্যাটিং নির্দেশিকা"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>

          {showSyntaxHelp && (
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              লেখা সিলেক্ট করে B / I / U চাপুন অথবা লাইনে কার্সার রেখে H1–H3, অ্যালাইনমেন্ট বা বুলেট দিন। চিহ্ন: <code className="font-mono">**বোল্ড**</code>, <code className="font-mono">*ইটালিক*</code>, <code className="font-mono">__আন্ডারলাইন__</code>, <code className="font-mono"># হেডিং</code>, <code className="font-mono">^c মাঝে</code>, <code className="font-mono">^r ডানে</code>, <code className="font-mono">^j জাস্টিফাই</code>, <code className="font-mono">- বুলেট</code>, <code className="font-mono">{'{#c00000|রঙিন}'}</code>, <code className="font-mono">{'<<pb>>'}</code> পেজ ব্রেক।
            </div>
          )}

          {showBijoyBanner && (
            <div className="mx-4 mt-3 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-amber-900 dark:text-amber-200">
                এই লেখাটি বিজয় (ANSI) মনে হচ্ছে।
              </span>
              <button
                type="button"
                onClick={onConvertBijoyInEditor}
                className="min-h-[36px] px-3 rounded-lg bg-amber-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 active:scale-[0.98]"
              >
                ইউনিকোডে কনভার্ট
              </button>
            </div>
          )}

          {/* Main Editor Textarea */}
          <div className="p-4">
            <textarea
              ref={taRef}
              value={settings.txt}
              onChange={(e) => onTextChange(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              placeholder="এখানে বাংলা বা ইংরেজিতে লিখুন বা পেস্ট করুন..."
              style={{
                fontFamily: `"${settings.ff}", 'FreeSans BN', system-ui, sans-serif`,
              }}
              className="w-full min-h-[230px] lg:min-h-[300px] bg-transparent text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 resize-y focus:outline-none"
            />
            <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {wordCount} শব্দ · {charCount} অক্ষর
              </span>
              {draftMsg && <span className="truncate">{draftMsg}</span>}
            </div>
          </div>
        </div>

        {/* 4 Compact Settings Tiles -> Bottom Sheets */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setActiveSheet('page')}
            className="min-h-[64px] p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-left flex items-start gap-3 active:scale-[0.98] transition-transform"
          >
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
              <Type className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                পেজ ও ফন্ট
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {settings.sz.toUpperCase()} · {settings.fs}pt · {settings.ff}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet('border')}
            className="min-h-[64px] p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-left flex items-start gap-3 active:scale-[0.98] transition-transform"
          >
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Square className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                মার্জিন ও বর্ডার
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {settings.mg}pt · বর্ডার: {BORDER_LABELS[settings.bs] || settings.bs}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet('cover')}
            className="min-h-[64px] p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-left flex items-start gap-3 active:scale-[0.98] transition-transform"
          >
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                কভার ও হেডার
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {settings.cv ? 'কভার চালু' : 'কভার বন্ধ'}
                {settings.pn ? ' · পেজ নম্বর' : ''}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet('security')}
            className="min-h-[64px] p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-left flex items-start gap-3 active:scale-[0.98] transition-transform"
          >
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                সুরক্ষা ও অপশন
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {settings.pw ? 'পাসওয়ার্ড সেট' : settings.wm ? 'ওয়াটারমার্ক চালু' : 'পাসওয়ার্ড / ফন্ট'}
              </div>
            </div>
          </button>
        </div>

        {/* Images Attachment Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                ছবি সংযুক্তি
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {images.length
                  ? `${images.length}টি ছবি · প্রতি পেজে ${settings.ipp}টি · ${settings.isc}%`
                  : 'লেখার পরে বা আগে ছবির পেজ যুক্ত হবে'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveSheet('images')}
                className="min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LayoutGrid className="w-4 h-4" />
                বিন্যাস
              </button>
              <button
                type="button"
                onClick={() => fileImgRef.current?.click()}
                className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 dark:bg-teal-500 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-transform"
              >
                <ImagePlus className="w-4 h-4" />
                ছবি বাছুন
              </button>
            </div>
          </div>

          <input
            ref={fileImgRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) onAddImages(e.target.files);
              e.target.value = '';
            }}
          />

          {images.length > 0 && (
            <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar snap-x">
              {images.map((im, idx) => (
                <div
                  key={im.id}
                  className="snap-start shrink-0 w-40 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 p-2 space-y-2"
                >
                  <img
                    src={im.url}
                    alt={im.name}
                    className="w-full h-24 object-contain rounded-xl bg-white dark:bg-slate-950"
                  />
                  <div className="grid grid-cols-4 gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveImage(idx, -1)}
                      className="h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center disabled:opacity-35"
                      aria-label="বামে নিন"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRotateImage(idx)}
                      className="h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center"
                      aria-label="ঘোরান"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveImage(idx)}
                      className="h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 flex items-center justify-center"
                      aria-label="মুছুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === images.length - 1}
                      onClick={() => onMoveImage(idx, 1)}
                      className="h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center disabled:opacity-35"
                      aria-label="ডানে নিন"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="ক্যাপশন"
                    value={im.cap}
                    onChange={(e) => onCaptionChange(idx, e.target.value)}
                    className="w-full h-8 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-600"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right / Bottom Preview & Export Studio Column */}
      <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer text-sm font-medium text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={livePreview}
                onChange={(e) => onToggleLivePreview(e.target.checked)}
                className="w-4 h-4 accent-teal-700 dark:accent-teal-500 rounded"
              />
              লাইভ প্রিভিউ
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onRefreshPreview}
                className="min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                প্রিভিউ
              </button>
              <button
                type="button"
                onClick={() => setActiveSheet('page')}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center lg:hidden"
                aria-label="সেটিংস"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Preview Strip */}
          {previewPages.length > 0 ? (
            <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory">
              {previewPages.map((src, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setZoomedPage(i)}
                  className="snap-center shrink-0 flex flex-col items-center gap-1.5 group text-left"
                >
                  <img
                    src={src}
                    alt={`পেজ ${i + 1}`}
                    className="h-56 sm:h-64 w-auto rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm bg-white group-active:scale-[0.98] transition-transform"
                  />
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {i + 1} / {previewPages.length}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="py-10 px-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 text-center text-xs text-slate-500 dark:text-slate-400">
              লেখা বা ছবি যোগ করলে এখানে পেজ প্রিভিউ দেখাবে
            </div>
          )}

          {statusMsg && (
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {statusMsg}
            </p>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onReadPdf}
              disabled={isBusy}
              className="min-h-[48px] px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50"
            >
              <BookOpen className="w-4 h-4" />
              পড়ুন
            </button>
            <button
              type="button"
              onClick={onPrintPdf}
              disabled={isBusy}
              className="min-h-[48px] px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              প্রিন্ট
            </button>
          </div>

          <button
            type="button"
            onClick={onDownloadPdf}
            disabled={isBusy}
            className="w-full min-h-[52px] px-5 rounded-2xl bg-slate-900 dark:bg-teal-500 text-white dark:text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2 shadow-lg shadow-slate-900/10 active:scale-[0.98] transition-transform disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            PDF ডাউনলোড
          </button>

          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            প্রিন্ট ডায়ালগে &quot;Save as PDF&quot; বেছে নিয়ে Margins: None রাখলে সবচেয়ে পরিষ্কার প্রিন্ট পাবেন।
          </p>
        </div>
      </div>

      {/* Page Zoom Modal */}
      {zoomedPage !== null && previewPages[zoomedPage] && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex flex-col"
          onClick={(e) => {
            if (e.target === e.currentTarget) setZoomedPage(null);
          }}
        >
          <div className="flex items-center justify-between px-4 h-14 text-white shrink-0">
            <span className="text-sm font-semibold">
              পেজ {zoomedPage + 1} / {previewPages.length}
            </span>
            <button
              type="button"
              onClick={() => setZoomedPage(null)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/10"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 overflow-auto p-4 flex items-center justify-center">
            <img
              src={previewPages[zoomedPage]}
              alt={`পেজ ${zoomedPage + 1}`}
              className="max-h-full max-w-full rounded-lg shadow-2xl bg-white"
            />
          </div>
          {previewPages.length > 1 && (
            <div className="flex items-center justify-center gap-4 pb-6 pt-2">
              <button
                type="button"
                disabled={zoomedPage === 0}
                onClick={() => setZoomedPage((p) => (p && p > 0 ? p - 1 : 0))}
                className="min-h-[44px] px-4 rounded-xl bg-white/15 text-white text-sm font-medium disabled:opacity-35"
              >
                আগের পেজ
              </button>
              <button
                type="button"
                disabled={zoomedPage === previewPages.length - 1}
                onClick={() =>
                  setZoomedPage((p) =>
                    p !== null && p < previewPages.length - 1 ? p + 1 : p,
                  )
                }
                className="min-h-[44px] px-4 rounded-xl bg-white/15 text-white text-sm font-medium disabled:opacity-35"
              >
                পরের পেজ
              </button>
            </div>
          )}
        </div>
      )}

      {/* Settings Bottom Sheets */}
      <SettingsSheets
        activeSheet={activeSheet}
        onClose={() => setActiveSheet(null)}
        settings={settings}
        onChange={onChangeSetting}
        fontOptions={fontOptions}
        onUploadFont={onUploadFont}
      />
    </div>
  );
}
