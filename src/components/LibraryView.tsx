import React, { useRef } from 'react';
import { BookOpen, FileUp, Trash2 } from 'lucide-react';
import type { LibraryPdfItem, ReadingProgressMap } from '../types';

interface LibraryViewProps {
  library: LibraryPdfItem[];
  progressMap: ReadingProgressMap;
  saveToBrowser: boolean;
  onToggleSaveToBrowser: (val: boolean) => void;
  onSelectLocalPdf: (file: File) => void;
  onOpenLibraryItem: (item: LibraryPdfItem) => void;
  onDeleteLibraryItem: (id: string) => void;
  readerMsg: string;
}

export function LibraryView({
  library,
  progressMap,
  saveToBrowser,
  onToggleSaveToBrowser,
  onSelectLocalPdf,
  onOpenLibraryItem,
  onDeleteLibraryItem,
  readerMsg,
}: LibraryViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) onSelectLocalPdf(f);
          }}
        />

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="w-full min-h-[52px] px-5 rounded-2xl bg-slate-900 dark:bg-teal-500 text-white dark:text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2.5 shadow-lg shadow-slate-900/10 active:scale-[0.98] transition-transform"
        >
          <FileUp className="w-5 h-5" />
          ফোন থেকে PDF খুলুন
        </button>

        <label className="flex items-start justify-between gap-3 py-1 min-h-[44px] cursor-pointer">
          <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            খোলা PDF ব্রাউজারে রাখুন (পরে আবার খোলা ও শেষ পেজ থেকে পড়া যাবে)
          </span>
          <input
            type="checkbox"
            checked={saveToBrowser}
            onChange={(e) => onToggleSaveToBrowser(e.target.checked)}
            className="w-5 h-5 mt-0.5 accent-teal-700 dark:accent-teal-500 rounded shrink-0"
          />
        </label>

        {readerMsg && (
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            {readerMsg}
          </p>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            আমার লাইব্রেরি
          </h2>
          <BookOpen className="w-5 h-5 text-teal-700 dark:text-teal-400" />
        </div>

        {library.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-1.5">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              এখনো কিছু নেই
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              পড়ার সময় নিচে-ওপরে স্ক্রল, দুই আঙুলে চিমটি দিয়ে জুম, রাত্রি মোড ও পেজ খোঁজা ব্যবহার করতে পারবেন।
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {library.map((item) => {
              const p = progressMap[item.id];
              return (
                <div
                  key={item.id}
                  className="px-4 py-3 min-h-[64px] flex items-center gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenLibraryItem(item)}
                    className="flex-1 min-w-0 text-left py-1"
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {item.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {(item.size / 1048576).toFixed(1)} MB{p ? ` · পেজ ${p.p}` : ''}
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenLibraryItem(item)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-semibold"
                    >
                      পড়ুন
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLibraryItem(item.id)}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 flex items-center justify-center"
                      aria-label={`${item.name} মুছুন`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
