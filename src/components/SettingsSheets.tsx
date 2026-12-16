import React, { useRef } from 'react';
import { Upload, Eye, EyeOff } from 'lucide-react';
import type {
  AlignOption,
  BorderStyle,
  FontOption,
  ImageFitMode,
  ImagePerPage,
  ImageVAlign,
  PageOrientation,
  PageSize,
  PdfSettings,
} from '../types';
import { BottomSheet } from './BottomSheet';

export type SheetType = null | 'page' | 'border' | 'cover' | 'security' | 'images';

interface SettingsSheetsProps {
  activeSheet: SheetType;
  onClose: () => void;
  settings: PdfSettings;
  onChange: <K extends keyof PdfSettings>(key: K, value: PdfSettings[K]) => void;
  fontOptions: FontOption[];
  onUploadFont: (file: File) => void;
}

const BORDER_OPTIONS: Array<{ value: BorderStyle; label: string }> = [
  { value: 'none', label: 'নেই' },
  { value: 'single', label: 'সরল লাইন' },
  { value: 'double', label: 'ডাবল' },
  { value: 'thickthin', label: 'মোটা-চিকন' },
  { value: 'dashed', label: 'ড্যাশ' },
  { value: 'dotted', label: 'ডট' },
  { value: 'round', label: 'গোল কোণা' },
  { value: 'corner', label: 'কোণা ব্র্যাকেট' },
  { value: 'ornate', label: 'অলংকৃত (ডায়মন্ড)' },
  { value: 'shadow', label: 'শ্যাডো বক্স' },
];

const inputCls =
  'w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600 dark:focus:border-teal-400';
const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5';

export function SettingsSheets({
  activeSheet,
  onClose,
  settings,
  onChange,
  fontOptions,
  onUploadFont,
}: SettingsSheetsProps) {
  const fontInputRef = useRef<HTMLInputElement>(null);
  const [showPw, setShowPw] = React.useState(false);

  return (
    <>
      <input
        ref={fontInputRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onUploadFont(f);
        }}
      />

      {/* Page, Font & Line */}
      <BottomSheet
        open={activeSheet === 'page'}
        title="পেজ, ফন্ট ও লাইন"
        onClose={onClose}
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>পেজ সাইজ</label>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(['a4', 'legal'] as PageSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onChange('sz', sz)}
                  className={`h-9 rounded-lg text-xs font-semibold uppercase transition-colors ${
                    settings.sz === sz
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelCls}>পেজের দিক</label>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(
                [
                  ['p', 'Portrait'],
                  ['l', 'Landscape'],
                ] as Array<[PageOrientation, string]>
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onChange('or', val)}
                  className={`h-9 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    settings.or === val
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

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              ফন্ট নির্বাচন
            </label>
            <button
              type="button"
              onClick={() => fontInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 min-h-[36px] px-2 rounded-lg active:bg-teal-50 dark:active:bg-teal-950/50"
            >
              <Upload className="w-3.5 h-3.5" />
              .ttf/.otf যোগ করুন
            </button>
          </div>
          <select
            value={settings.ff}
            onChange={(e) => onChange('ff', e.target.value)}
            className={inputCls}
          >
            <optgroup label="বাংলা ফন্ট (বিল্ট-ইন)">
              {fontOptions
                .filter((opt) => !opt.category || opt.category === 'bangla')
                .map((opt) => (
                  <option key={opt.name} value={opt.name}>
                    {opt.label}
                  </option>
                ))}
            </optgroup>
            <optgroup label="ইংরেজি ফন্ট (বিল্ট-ইন · বাংলা সাপোর্টসহ)">
              {fontOptions
                .filter((opt) => opt.category === 'english')
                .map((opt) => (
                  <option key={opt.name} value={opt.name}>
                    {opt.label}
                  </option>
                ))}
            </optgroup>
            {fontOptions.some((opt) => opt.category === 'custom') && (
              <optgroup label="আপনার যোগ করা ফন্ট">
                {fontOptions
                  .filter((opt) => opt.category === 'custom')
                  .map((opt) => (
                    <option key={opt.name} value={opt.name}>
                      {opt.label}
                    </option>
                  ))}
              </optgroup>
            )}
          </select>
          <div
            className="mt-2 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-800 dark:text-slate-100 leading-relaxed"
            style={{ fontFamily: `"${settings.ff}", 'FreeSans BN', sans-serif` }}
          >
            আমার সোনার বাংলা — The quick brown fox 123
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            ১২টি জনপ্রিয় বাংলা ও ৭টি ইংরেজি ফন্ট অ্যাপের সাথেই বিল্ট-ইন আছে (সম্পূর্ণ অফলাইন)। চাইলে নিজস্ব .ttf/.otf ফন্টও যোগ করতে পারেন।
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>ফন্ট সাইজ</label>
            <input
              type="number"
              min={8}
              max={40}
              value={settings.fs}
              onChange={(e) => onChange('fs', Number(e.target.value) || 13)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>লাইন গ্যাপ</label>
            <input
              type="number"
              step="0.1"
              min={1}
              max={3}
              value={settings.ls}
              onChange={(e) => onChange('ls', Number(e.target.value) || 1.6)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>মার্জিন (pt)</label>
            <input
              type="number"
              min={10}
              max={120}
              value={settings.mg}
              onChange={(e) => onChange('mg', Number(e.target.value) || 50)}
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>PDF মান</label>
          <select
            value={settings.qual}
            onChange={(e) => onChange('qual', e.target.value)}
            className={inputCls}
          >
            <option value="1.4">কম (ছোট ফাইল)</option>
            <option value="2">মাঝারি (প্রস্তাবিত)</option>
            <option value="3">উচ্চ (বড় ফাইল)</option>
          </select>
        </div>

        <label className="flex items-center justify-between gap-3 py-2 min-h-[48px] cursor-pointer">
          <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
            লেখা এক পেজে ধরাও (ফন্ট নিজে ছোট হবে)
          </span>
          <input
            type="checkbox"
            checked={settings.fit1}
            onChange={(e) => onChange('fit1', e.target.checked)}
            className="w-5 h-5 accent-teal-700 dark:accent-teal-500 rounded"
          />
        </label>
      </BottomSheet>

      {/* Margins & Borders */}
      <BottomSheet
        open={activeSheet === 'border'}
        title="মার্জিন ও বর্ডার"
        onClose={onClose}
      >
        <div>
          <p className={labelCls}>আলাদা দিকের মার্জিন (খালি রাখলে মূল মার্জিন ব্যবহৃত হবে)</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="text-[11px] text-slate-500 mb-1 block">উপরে</label>
              <input
                type="number"
                min={0}
                max={200}
                placeholder="সব দিক"
                value={settings.mgt}
                onChange={(e) => onChange('mgt', e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-500 mb-1 block">নিচে</label>
              <input
                type="number"
                min={0}
                max={200}
                placeholder="সব দিক"
                value={settings.mgb}
                onChange={(e) => onChange('mgb', e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-500 mb-1 block">বামে</label>
              <input
                type="number"
                min={0}
                max={200}
                placeholder="সব দিক"
                value={settings.mgl}
                onChange={(e) => onChange('mgl', e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-500 mb-1 block">ডানে</label>
              <input
                type="number"
                min={0}
                max={200}
                placeholder="সব দিক"
                value={settings.mgr}
                onChange={(e) => onChange('mgr', e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
        </div>

        <div>
          <label className={labelCls}>বর্ডার স্টাইল</label>
          <div className="grid grid-cols-2 gap-2">
            {BORDER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange('bs', opt.value)}
                className={`min-h-[44px] px-3 rounded-xl text-left text-sm font-medium border transition-colors ${
                  settings.bs === opt.value
                    ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-600 dark:border-teal-400 text-teal-900 dark:text-teal-200'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>বর্ডারের রং</label>
            <input
              type="color"
              value={settings.bc}
              onChange={(e) => onChange('bc', e.target.value)}
              className="w-full h-11 p-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer"
            />
          </div>
          <div>
            <label className={labelCls}>মোটা (pt)</label>
            <input
              type="number"
              step="0.5"
              min={0.5}
              max={8}
              value={settings.bw}
              onChange={(e) => onChange('bw', Number(e.target.value) || 1.5)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>কিনারা দূরত্ব (pt)</label>
            <input
              type="number"
              min={4}
              max={100}
              value={settings.bi}
              onChange={(e) => onChange('bi', Number(e.target.value) || 20)}
              className={inputCls}
            />
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          বর্ডার চালু থাকলে লেখা, ছবি, টেবিল, হেডার-ফুটার ও পেজ নম্বর সবসময় বর্ডারের ভিতরেই থাকে।
        </p>
      </BottomSheet>

      {/* Cover, Header & Footer */}
      <BottomSheet
        open={activeSheet === 'cover'}
        title="কভার, হেডার ও ফুটার"
        onClose={onClose}
      >
        <label className="flex items-center justify-between gap-3 py-1 min-h-[48px] cursor-pointer border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              কভার পেজ যুক্ত করুন
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              ডকুমেন্টের শুরুতে আলাদা শিরোনাম পেজ তৈরি হবে
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.cv}
            onChange={(e) => onChange('cv', e.target.checked)}
            className="w-5 h-5 accent-teal-700 dark:accent-teal-500 rounded"
          />
        </label>

        <div className="space-y-3">
          <div>
            <label className={labelCls}>কভার টাইটেল</label>
            <input
              type="text"
              placeholder="কভার পেজের শিরোনাম"
              value={settings.cvt}
              onChange={(e) => onChange('cvt', e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>সাবটাইটেল</label>
              <input
                type="text"
                value={settings.cvs}
                onChange={(e) => onChange('cvs', e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>লেখক / তারিখ</label>
              <input
                type="text"
                value={settings.cva}
                onChange={(e) => onChange('cva', e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div>
            <label className={labelCls}>হেডার (প্রতি পেজের উপরে)</label>
            <input
              type="text"
              placeholder="যেমন: {title}"
              value={settings.hd}
              onChange={(e) => onChange('hd', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>ফুটার (প্রতি পেজের নিচে)</label>
            <input
              type="text"
              placeholder="যেমন: পেজ {n} / {N}"
              value={settings.ft}
              onChange={(e) => onChange('ft', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>হেডার/ফুটার অবস্থান</label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(
                [
                  ['l', 'বামে'],
                  ['c', 'মাঝে'],
                  ['r', 'ডানে'],
                ] as Array<[AlignOption, string]>
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onChange('hfa', val)}
                  className={`h-9 rounded-lg text-xs font-medium transition-colors ${
                    settings.hfa === val
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 py-1 min-h-[44px] cursor-pointer">
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
              নিচে পেজ নম্বর দেখান
            </span>
            <input
              type="checkbox"
              checked={settings.pn}
              onChange={(e) => onChange('pn', e.target.checked)}
              className="w-5 h-5 accent-teal-700 dark:accent-teal-500 rounded"
            />
          </label>
        </div>
      </BottomSheet>

      {/* Watermark, Password & Advanced */}
      <BottomSheet
        open={activeSheet === 'security'}
        title="ওয়াটারমার্ক, পাসওয়ার্ড ও ফন্ট"
        onClose={onClose}
      >
        <div>
          <label className={labelCls}>ওয়াটারমার্ক (ঐচ্ছিক)</label>
          <input
            type="text"
            placeholder="যেমন: গোপনীয়"
            value={settings.wm}
            onChange={(e) => onChange('wm', e.target.value)}
            className={inputCls}
          />
        </div>

        <div>
          <label className={labelCls}>PDF পাসওয়ার্ড (ঐচ্ছিক)</label>
          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              autoComplete="off"
              placeholder="খুলতে পাসওয়ার্ড লাগবে"
              value={settings.pw}
              onChange={(e) => onChange('pw', e.target.value)}
              className={`${inputCls} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-slate-500 dark:text-slate-400"
              aria-label={showPw ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
            >
              {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            পাসওয়ার্ড দিলে PDF ফাইল RC4-128 এনক্রিপশনসহ তৈরি হবে।
          </p>
        </div>

        <label className="flex items-center justify-between gap-3 py-2 min-h-[48px] cursor-pointer border-t border-slate-100 dark:border-slate-800 pt-3">
          <div>
            <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
              ছবি আগে রাখুন
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              চালু করলে লেখার পেজগুলোর আগেই ছবির পেজ আসবে
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.imgfirst}
            onChange={(e) => onChange('imgfirst', e.target.checked)}
            className="w-5 h-5 accent-teal-700 dark:accent-teal-500 rounded"
          />
        </label>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => fontInputRef.current?.click()}
            className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
          >
            <Upload className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            ফন্ট ফাইল যোগ করুন (.ttf / .otf / .woff)
          </button>
        </div>
      </BottomSheet>

      {/* Image Layout Settings */}
      <BottomSheet
        open={activeSheet === 'images'}
        title="ছবির পেজ বিন্যাস"
        onClose={onClose}
      >
        <div>
          <label className={labelCls}>প্রতি পেজে ছবি</label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['1', '১টি'],
                ['2', '২টি (উপর-নিচ)'],
                ['4', '৪টি (২×২)'],
              ] as Array<[ImagePerPage, string]>
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => onChange('ipp', val)}
                className={`min-h-[44px] px-2 rounded-xl text-xs font-medium border transition-colors ${
                  settings.ipp === val
                    ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-600 dark:border-teal-400 text-teal-900 dark:text-teal-200'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>ছবির আকার (%)</label>
            <input
              type="number"
              min={30}
              max={100}
              value={settings.isc}
              onChange={(e) => onChange('isc', Number(e.target.value) || 100)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>ছবি ফিট</label>
            <select
              value={settings.ifm}
              onChange={(e) => onChange('ifm', e.target.value as ImageFitMode)}
              className={inputCls}
            >
              <option value="fit">পুরো ছবি</option>
              <option value="fill">ঘর ভরে (ক্রপ)</option>
            </select>
          </div>
        </div>

        <div>
          <label className={labelCls}>অবস্থান</label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['center', 'মাঝখানে'],
                ['top', 'উপরে'],
              ] as Array<[ImageVAlign, string]>
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => onChange('iva', val)}
                className={`min-h-[44px] rounded-xl text-sm font-medium border transition-colors ${
                  settings.iva === val
                    ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-600 dark:border-teal-400 text-teal-900 dark:text-teal-200'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </BottomSheet>
    </>
  );
}
