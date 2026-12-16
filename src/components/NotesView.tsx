import React from 'react';
import { Bookmark, FileText, FolderOpen, Trash2 } from 'lucide-react';
import type { SavedNote } from '../types';

interface NotesViewProps {
  notes: SavedNote[];
  onOpenNote: (note: SavedNote) => void;
  onDeleteNote: (id: number) => void;
}

export function NotesView({ notes, onOpenNote, onDeleteNote }: NotesViewProps) {
  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              সংরক্ষিত লেখা
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {notes.length
                ? `${notes.length}টি নোট ব্রাউজারে সংরক্ষিত আছে`
                : 'এখনো কোনো লেখা সংরক্ষণ করা হয়নি'}
            </p>
          </div>
          <Bookmark className="w-5 h-5 text-teal-700 dark:text-teal-400" />
        </div>

        {notes.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-2">
            <FileText className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              কিছু সংরক্ষণ করা নেই
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              PDF তৈরি ট্যাব থেকে &quot;সংরক্ষণ&quot; চাপলে লেখাগুলো এখানে জমা থাকবে।
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {notes.map((n) => (
              <div
                key={n.id}
                className="px-4 py-3 min-h-[64px] flex items-center gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <button
                  type="button"
                  onClick={() => onOpenNote(n)}
                  className="flex-1 min-w-0 text-left py-1"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {n.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {new Date(n.ts).toLocaleDateString('bn-BD')} · {n.text.trim().length} অক্ষর
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenNote(n)}
                    className="min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    খুলুন
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(n.id)}
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 flex items-center justify-center"
                    aria-label={`${n.title} মুছুন`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
