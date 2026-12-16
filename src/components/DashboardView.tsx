import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  Contact,
  Copy,
  FileEdit,
  FileText,
  FolderOpen,
  Languages,
  Maximize2,
  MessageSquare,
  Phone,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { triggerFileDownload } from '../lib/storage';
import type {
  ActiveTab,
  DashboardStats,
  LibraryPdfItem,
  PdfImageItem,
  PdfSettings,
  ReadingProgressMap,
  SavedNote,
} from '../types';

interface DashboardViewProps {
  stats: DashboardStats;
  settings: PdfSettings;
  images: PdfImageItem[];
  notes: SavedNote[];
  library: LibraryPdfItem[];
  progressMap: ReadingProgressMap;
  customFontsCount: number;
  onNavigate: (tab: ActiveTab) => void;
  onOpenNote: (note: SavedNote) => void;
  onOpenLibraryItem: (item: LibraryPdfItem) => void;
}

const CREATOR_PHOTO_URL =
  '/assets/aistudio/Whisk_aa648c17df92f338e83442f546a099a8dr_61cb9d97.png';
const CREATOR_NAME = 'মাসুম বিল্লাহ';
const CREATOR_PHONE = '01303557531';

type AboutSectionTab = 'overview' | 'features' | 'activity';
type DocFilter = 'all' | 'notes' | 'pdfs';

export function DashboardView({
  stats,
  settings,
  images,
  notes,
  library,
  progressMap,
  customFontsCount,
  onNavigate,
  onOpenNote,
  onOpenLibraryItem,
}: DashboardViewProps) {
  const [sectionTab, setSectionTab] = useState<AboutSectionTab>('overview');
  const [filter, setFilter] = useState<DocFilter>('all');
  const [query, setQuery] = useState('');
  const [phoneCopied, setPhoneCopied] = useState(false);
  const [sharedOk, setSharedOk] = useState(false);
  const [vcardSaved, setVcardSaved] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const wordCount = settings.txt.trim() ? settings.txt.trim().split(/\s+/).length : 0;
  const totalLibMb = useMemo(
    () => library.reduce((sum, item) => sum + item.size, 0) / 1048576,
    [library],
  );

  const storageCapable = useMemo(() => {
    try {
      return typeof indexedDB !== 'undefined' && typeof localStorage !== 'undefined';
    } catch {
      return false;
    }
  }, []);

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString('bn-BD', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
    [],
  );

  const weekBars = useMemo(() => {
    const out: Array<{ key: string; label: string; count: number }> = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('bn-BD', { weekday: 'short' });
      out.push({ key, label, count: stats.daily[key] || 0 });
    }
    return out;
  }, [stats.daily]);

  const maxWeekCount = Math.max(1, ...weekBars.map((b) => b.count));

  const combinedItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items: Array<
      | { kind: 'note'; id: string; title: string; ts: number; meta: string; raw: SavedNote }
      | { kind: 'pdf'; id: string; title: string; ts: number; meta: string; raw: LibraryPdfItem }
    > = [];

    if (filter === 'all' || filter === 'notes') {
      notes.forEach((n) => {
        items.push({
          kind: 'note',
          id: `note-${n.id}`,
          title: n.title,
          ts: n.ts,
          meta: `সংরক্ষিত লেখা · ${new Date(n.ts).toLocaleDateString('bn-BD')} · ${n.text.trim().length} অক্ষর`,
          raw: n,
        });
      });
    }

    if (filter === 'all' || filter === 'pdfs') {
      library.forEach((f) => {
        const p = progressMap[f.id];
        items.push({
          kind: 'pdf',
          id: `pdf-${f.id}`,
          title: f.name,
          ts: f.ts,
          meta: `লাইব্রেরি PDF · ${(f.size / 1048576).toFixed(1)} MB${p ? ` · পেজ ${p.p}` : ''}`,
          raw: f,
        });
      });
    }

    return items
      .filter((it) => !q || it.title.toLowerCase().includes(q))
      .sort((a, b) => b.ts - a.ts);
  }, [filter, query, notes, library, progressMap]);

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
  };

  const handleCopyPhone = async () => {
    await copyText(CREATOR_PHONE);
    setPhoneCopied(true);
    window.setTimeout(() => setPhoneCopied(false), 2000);
  };

  const handleDownloadVcard = () => {
    const vcf = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'FN:মাসুম বিল্লাহ',
      'N:বিল্লাহ;মাসুম;;;',
      `TEL;TYPE=CELL:${CREATOR_PHONE}`,
      'NOTE:PDF মেকার অ্যাপ নির্মাতা',
      'END:VCARD',
    ].join('\r\n');
    triggerFileDownload(
      'Masum_Billah.vcf',
      new Blob([vcf], { type: 'text/vcard;charset=utf-8' }),
    );
    setVcardSaved(true);
    window.setTimeout(() => setVcardSaved(false), 2200);
  };

  const handleShareProfile = async () => {
    const text = `PDF মেকার — নির্মাতা: ${CREATOR_NAME}, যোগাযোগ: ${CREATOR_PHONE}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `নির্মাতা ${CREATOR_NAME}`, text });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await copyText(text);
    setSharedOk(true);
    window.setTimeout(() => setSharedOk(false), 2000);
  };

  const smartTools: Array<{
    tab: ActiveTab;
    title: string;
    desc: string;
    stat: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      tab: 'create',
      title: 'স্মার্ট PDF মেকার',
      desc: 'বাংলা ও ইংরেজি ফরম্যাটিং, ১০ ধরনের বর্ডার, কভার, ওয়াটারমার্ক ও পাসওয়ার্ড সুরক্ষা।',
      stat: `${wordCount} শব্দ খসড়ায়`,
      icon: FileEdit,
    },
    {
      tab: 'bijoy',
      title: 'বিজয় → ইউনিকোড',
      desc: 'বিজয় ANSI লেখা তাৎক্ষণিক ইউনিকোডে রূপান্তর, বাংলা অঙ্ক ও কাস্টম যুক্তাক্ষর ম্যাপ।',
      stat: 'অটো-ডিটেক্ট সক্রিয়',
      icon: Languages,
    },
    {
      tab: 'read',
      title: 'অফলাইন PDF রিডার',
      desc: 'পাসওয়ার্ড সুরক্ষিত PDF খোলা, রাত্রি মোড, চিমটি জুম ও ভেতরের লেখা অনুসন্ধান।',
      stat: `${library.length}টি ফাইল লাইব্রেরিতে`,
      icon: BookOpen,
    },
    {
      tab: 'notes',
      title: 'সংরক্ষিত লেখা',
      desc: 'গুরুত্বপূর্ণ ডকুমেন্ট ও নোট ব্রাউজারে অফলাইন সংরক্ষণ ও এক ক্লিকে এডিটরে খোলা।',
      stat: `${notes.length}টি সংরক্ষিত নোট`,
      icon: Bookmark,
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Hero Split: Creator & Smart About Centerpiece */}
      <section
        aria-label="স্মার্ট অ্যাবাউট ড্যাশবোর্ড"
        className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Typographic Creator & Smart Actions Column */}
          <div className="lg:col-span-7 p-5 sm:p-7 flex flex-col justify-between gap-5 order-2 lg:order-1">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-teal-700 dark:text-teal-400">
                  স্মার্ট অ্যাবাউট ড্যাশবোর্ড
                </span>
                <span aria-hidden="true">·</span>
                <span>অফলাইন স্টুডিও</span>
                <span aria-hidden="true">·</span>
                <span>{todayLabel}</span>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  নির্মাতার নাম
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                  {CREATOR_NAME}
                </h2>
              </div>

              <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
                সহজ, দ্রুত এবং সম্পূর্ণ অফলাইনে বাংলা ও ইংরেজি ডকুমেন্ট তৈরি, বিজয় থেকে ইউনিকোড রূপান্তর এবং স্মার্ট PDF পড়ার অভিজ্ঞতা দেওয়ার জন্য এই অ্যাপটি নির্মিত হয়েছে।
              </p>

              {/* Highlighted Creator Contact Strip (Unboxed hairline panel, zero pills) */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    সরাসরি যোগাযোগ ও হেল্পলাইন
                  </span>
                  <span className="text-lg sm:text-xl font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white">
                    {CREATOR_PHONE}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`tel:${CREATOR_PHONE}`}
                    className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-teal-500 text-white dark:text-slate-950 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform"
                  >
                    <Phone className="w-4 h-4" />
                    কল করুন
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyPhone}
                    className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform"
                  >
                    {phoneCopied ? (
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    {phoneCopied ? 'কপি হয়েছে' : 'নম্বর কপি'}
                  </button>
                </div>
              </div>
            </div>

            {/* Smart Action Buttons Row */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadVcard}
                className="min-h-[44px] px-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform"
              >
                {vcardSaved ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Contact className="w-4 h-4" />
                )}
                {vcardSaved ? 'কন্টাক্ট সেভ হয়েছে' : 'ফোনে সেভ (.vcf)'}
              </button>

              <a
                href={`sms:${CREATOR_PHONE}`}
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform"
              >
                <MessageSquare className="w-4 h-4" />
                মেসেজ পাঠান
              </a>

              <button
                type="button"
                onClick={handleShareProfile}
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform"
              >
                {sharedOk ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                {sharedOk ? 'তথ্য কপি হয়েছে' : 'শেয়ার করুন'}
              </button>

              <button
                type="button"
                onClick={() => onNavigate('create')}
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform"
              >
                <FileEdit className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                PDF তৈরি শুরু করুন
              </button>
            </div>
          </div>

          {/* Right Full-Height Monochrome Portrait Visual Showcase */}
          <div className="lg:col-span-5 relative min-h-[280px] sm:min-h-[340px] lg:min-h-full bg-slate-950 order-1 lg:order-2 overflow-hidden group">
            {!photoFailed ? (
              <img
                src={CREATOR_PHOTO_URL}
                alt={`নির্মাতা ${CREATOR_NAME}`}
                referrerPolicy="no-referrer"
                onError={() => setPhotoFailed(true)}
                className="w-full h-full lg:absolute lg:inset-0 object-cover object-center transition-transform duration-300 group-hover:scale-[1.02]"
              />
            ) : (
              <div className="w-full h-full min-h-[280px] flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-800 to-slate-950 text-slate-200 p-6 text-center">
                <User className="w-12 h-12 text-slate-400" />
                <div className="text-base font-bold">{CREATOR_NAME}</div>
                <div className="text-xs font-mono tabular-nums text-slate-400">
                  {CREATOR_PHONE}
                </div>
              </div>
            )}

            {/* Measured contrast scrim at bottom */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

            <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-5 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-teal-300">
                  নির্মাতা পরিচিতি
                </p>
                <p className="text-base font-bold text-white truncate">
                  {CREATOR_NAME}
                </p>
                <p className="text-xs font-mono tabular-nums text-slate-200">
                  {CREATOR_PHONE}
                </p>
              </div>
              {!photoFailed && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-black/55 hover:bg-black/75 text-white border border-white/20 flex items-center justify-center backdrop-blur-sm shrink-0"
                  aria-label="ছবি বড় করে দেখুন"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Real Metrics & Capabilities Strip */}
      <section
        aria-label="অ্যাপ পরিসংখ্যান"
        className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-100 dark:divide-slate-800">
          <div className="p-4 sm:p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              মোট তৈরি PDF
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {stats.createdCount}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              মোট {stats.totalPagesExported} পেজ রপ্তানি
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              সংরক্ষিত নোটস
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {notes.length}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              অফলাইন স্টোরেজ
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              লাইব্রেরি ফাইল
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {library.length}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {totalLibMb.toFixed(1)} MB সংরক্ষিত
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              অফলাইন মোড
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-teal-700 dark:text-teal-400">
              ১০০%
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {customFontsCount + 2}টি বাংলা ফন্ট প্রস্তুত
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Segmented Control for Smart About Sections */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div
          className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full sm:w-auto"
          role="tablist"
          aria-label="স্মার্ট অ্যাবাউট বিভাগ"
        >
          {(
            [
              ['overview', 'স্মার্ট পরিচিতি'],
              ['features', 'সকল ফিচার'],
              ['activity', 'ডকুমেন্ট ও কার্যক্রম'],
            ] as Array<[AboutSectionTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={sectionTab === id}
              onClick={() => setSectionTab(id)}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                sectionTab === id
                  ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Section 1: Smart Overview (About Creator + Quick Tools + System Status) */}
      {sectionTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
          {/* Smart Feature Launchpad */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                অ্যাপের মূল সুবিধাসমূহ
              </h3>
              <Sparkles className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {smartTools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.tab}
                    type="button"
                    onClick={() => onNavigate(tool.tab)}
                    className="w-full p-4 sm:px-5 min-h-[72px] flex items-start gap-3.5 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {tool.title}
                        </span>
                        <span className="text-xs font-medium text-teal-700 dark:text-teal-400 whitespace-nowrap shrink-0 tabular-nums">
                          {tool.stat}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {tool.desc}
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Creator & App Technical Info Card */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                স্মার্ট পরিচিতি ও তথ্য
              </h3>
              <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            </div>

            <div className="px-5 py-2 divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">নির্মাতা</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {CREATOR_NAME}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">মোবাইল নম্বর</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {CREATOR_PHONE}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">অ্যাপের ধরন</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  অফলাইন PDF স্টুডিও
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">সক্রিয় ফন্ট</span>
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {settings.ff}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">পেজ সেটআপ</span>
                <span className="font-medium tabular-nums text-slate-800 dark:text-slate-200">
                  {settings.sz.toUpperCase()} · {settings.or === 'p' ? 'Portrait' : 'Landscape'} · {settings.fs}pt
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">ব্রাউজার স্টোরেজ</span>
                <span
                  className={`font-semibold ${
                    storageCapable
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {storageCapable ? 'সক্রিয় ও প্রস্তুত' : 'সীমিত মোড'}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">বর্তমান খসড়া</span>
                <span className="font-medium tabular-nums text-slate-800 dark:text-slate-200">
                  {wordCount} শব্দ · {images.length} ছবি
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Section 2: All Detailed Smart Capabilities */}
      {sectionTab === 'features' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {smartTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <div
                key={tool.tab}
                className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      {tool.stat}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {tool.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {tool.desc}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(tool.tab)}
                  className="min-h-[44px] w-full px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 text-slate-900 dark:text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  ব্যবহার করুন
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Section 3: Recent Documents + 7-Day Activity */}
      {sectionTab === 'activity' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 space-y-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                সাম্প্রতিক ডকুমেন্ট ও নোট
              </h3>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="নোট বা PDF খুঁজুন..."
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
                  />
                </div>

                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0">
                  {(
                    [
                      ['all', 'সবগুলো'],
                      ['notes', 'লেখা'],
                      ['pdfs', 'PDF'],
                    ] as Array<[DocFilter, string]>
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFilter(val)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        filter === val
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {combinedItems.length === 0 ? (
              <div className="py-12 px-5 text-center space-y-3">
                <FileText className="w-9 h-9 mx-auto text-slate-300 dark:text-slate-700" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {query.trim()
                      ? 'কোনো মিল খুঁজে পাওয়া যায়নি'
                      : 'এখনো কোনো ডকুমেন্ট বা PDF জমা নেই'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    নতুন লেখা সংরক্ষণ করলে বা PDF খুললে এখানে তালিকা দেখা যাবে।
                  </p>
                </div>
                {!query.trim() && (
                  <button
                    type="button"
                    onClick={() => onNavigate('create')}
                    className="min-h-[44px] px-4 rounded-xl bg-teal-700 dark:bg-teal-500 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <FileEdit className="w-4 h-4" />
                    প্রথম ডকুমেন্ট তৈরি করুন
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {combinedItems.slice(0, 6).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.kind === 'note') onOpenNote(item.raw);
                      else onOpenLibraryItem(item.raw);
                    }}
                    className="w-full px-5 py-3 min-h-[60px] flex items-center gap-3 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        item.kind === 'note'
                          ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400'
                          : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400'
                      }`}
                    >
                      {item.kind === 'note' ? (
                        <FileText className="w-4 h-4" />
                      ) : (
                        <BookOpen className="w-4 h-4" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                        {item.meta}
                      </div>
                    </div>
                    <FolderOpen className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                সাপ্তাহিক PDF কার্যক্রম
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                ৭ দিন
              </span>
            </div>

            <div className="p-5 space-y-5">
              <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
                {weekBars.map((bar) => {
                  const pct = bar.count
                    ? Math.max(16, Math.round((bar.count / maxWeekCount) * 100))
                    : 8;
                  return (
                    <div
                      key={bar.key}
                      className="flex flex-col items-center gap-1.5 h-full justify-end"
                    >
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {bar.count}
                      </span>
                      <div className="w-full max-w-[26px] flex-1 flex items-end">
                        <div
                          className={`w-full rounded-t-lg transition-all ${
                            bar.count > 0
                              ? 'bg-teal-700 dark:bg-teal-500'
                              : 'bg-slate-100 dark:bg-slate-800'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {bar.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-3 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">
                    শেষ তৈরি PDF
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {stats.lastCreatedTitle
                      ? `${stats.lastCreatedTitle} (${
                          stats.lastCreatedTs
                            ? new Date(stats.lastCreatedTs).toLocaleDateString('bn-BD')
                            : ''
                        })`
                      : 'এখনো তৈরি হয়নি'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Portrait Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex flex-col"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`নির্মাতা ${CREATOR_NAME}`}
        >
          <div className="flex items-center justify-between px-4 h-14 text-white shrink-0">
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">{CREATOR_NAME}</div>
              <div className="text-xs font-mono tabular-nums text-slate-300">
                {CREATOR_PHONE}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-white/10"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 p-4 flex items-center justify-center overflow-hidden">
            <img
              src={CREATOR_PHOTO_URL}
              alt={`নির্মাতা ${CREATOR_NAME}`}
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full rounded-2xl shadow-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
