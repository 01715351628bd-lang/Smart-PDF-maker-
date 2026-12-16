import React from 'react';
import { Check, Moon, Sun } from 'lucide-react';
import type { AppAccentTheme, AppSurfaceMode } from '../types';
import { BottomSheet } from './BottomSheet';

export const ACCENT_THEMES: Array<{
  id: AppAccentTheme;
  name: string;
  hex: string;
}> = [
  { id: 'teal', name: 'সবুজ-নীল', hex: '#0F766E' },
  { id: 'blue', name: 'রয়্যাল নীল', hex: '#1D4ED8' },
  { id: 'rose', name: 'সিঁদুর লাল', hex: '#BE123C' },
  { id: 'violet', name: 'বেগুনি', hex: '#6D28D9' },
  { id: 'emerald', name: 'পান্না সবুজ', hex: '#047857' },
  { id: 'amber', name: 'সোনালি অ্যাম্বার', hex: '#B45309' },
];

const SURFACE_OPTIONS: Array<{
  id: AppSurfaceMode;
  name: string;
  swatch: string;
}> = [
  { id: 'paper', name: 'কাগজ (ডিফল্ট)', swatch: '#F8F7F4' },
  { id: 'crisp', name: 'উষ্ণ সাদা', swatch: '#F8FAFC' },
  { id: 'sepia', name: 'আরামদায়ক ক্রিম', swatch: '#F4EFE6' },
];

interface ThemeSheetProps {
  open: boolean;
  onClose: () => void;
  accentTheme: AppAccentTheme;
  onChangeAccent: (theme: AppAccentTheme) => void;
  surfaceMode: AppSurfaceMode;
  onChangeSurface: (surface: AppSurfaceMode) => void;
  darkMode: boolean;
  onToggleDarkMode: (dark: boolean) => void;
}

export function ThemeSheet({
  open,
  onClose,
  accentTheme,
  onChangeAccent,
  surfaceMode,
  onChangeSurface,
  darkMode,
  onToggleDarkMode,
}: ThemeSheetProps) {
  return (
    <BottomSheet open={open} title="কালার ও থিম পছন্দ" onClose={onClose}>
      <div className="space-y-5">
        {/* Light / Dark Mode Switch */}
        <div>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
            ডিসপ্লে মোড
          </p>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => onToggleDarkMode(false)}
              className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                !darkMode
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sun className="w-4 h-4" />
              লাইট মোড
            </button>
            <button
              type="button"
              onClick={() => onToggleDarkMode(true)}
              className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                darkMode
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Moon className="w-4 h-4" />
              ডার্ক মোড
            </button>
          </div>
        </div>

        {/* Accent Color Swatches */}
        <div>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
            অ্যাপের মূল কালার থিম
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {ACCENT_THEMES.map((item) => {
              const selected = accentTheme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeAccent(item.id)}
                  className={`min-h-[52px] px-3 py-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition-all active:scale-[0.98] ${
                    selected
                      ? 'border-teal-600 dark:border-teal-400 bg-teal-50/70 dark:bg-teal-950/50 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-white shadow-sm"
                    style={{ backgroundColor: item.hex }}
                  >
                    {selected && <Check className="w-4 h-4" />}
                  </span>
                  <span className="text-xs font-semibold truncate">{item.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Light Surface Tone Selector */}
        {!darkMode && (
          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              ব্যাকগ্রাউন্ড পেপার টোন
            </p>
            <div className="grid grid-cols-3 gap-2">
              {SURFACE_OPTIONS.map((opt) => {
                const selected = surfaceMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeSurface(opt.id)}
                    className={`min-h-[56px] p-2.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
                      selected
                        ? 'border-teal-600 bg-teal-50/60 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-full border border-slate-300"
                      style={{ backgroundColor: opt.swatch }}
                    />
                    <span className="text-[11px] font-semibold truncate max-w-full">
                      {opt.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
