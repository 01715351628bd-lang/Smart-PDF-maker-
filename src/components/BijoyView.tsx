import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Copy, Plus } from 'lucide-react';
import { bijoy2uni } from '../lib/bijoy';

interface BijoyViewProps {
  customMap: string;
  onChangeCustomMap: (val: string) => void;
  onSendToEditor: (text: string) => void;
}

export function BijoyView({
  customMap,
  onChangeCustomMap,
  onSendToEditor,
}: BijoyViewProps) {
  const [input, setInput] = useState('');
  const [convertDigits, setConvertDigits] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showCustom, setShowCustom] = useState(false);

  const result = useMemo(
    () => bijoy2uni(input, { digits: convertDigits, custom: customMap }),
    [input, convertDigits, customMap],
  );

  const statusText = useMemo(() => {
    if (copied) return 'কপি হয়েছে ✓';
    if (result.bad.length) {
      return (
        'অপরিচিত চিহ্ন (রূপান্তর হয়নি): ' +
        result.bad.join(' ') +
        ' — কাস্টম ম্যাপে যোগ করুন।'
      );
    }
    return input ? 'রূপান্তর সম্পন্ন ✓' : '';
  }, [copied, result.bad, input]);

  const handleCopy = async () => {
    if (!result.text) return;
    try {
      await navigator.clipboard.writeText(result.text);
    } catch {
      // fallback copy via temporary textarea
      const ta = document.createElement('textarea');
      ta.value = result.text;
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
        <div>
          <label
            htmlFor="bijoy-in"
            className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
          >
            বিজয় (ANSI) লেখা এখানে পেস্ট করুন
          </label>
          <textarea
            id="bijoy-in"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="যেমন: Avgvi †mvbvi evsjv"
            className="w-full min-h-[140px] p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          />
        </div>

        <label className="flex items-center justify-between gap-3 py-1 min-h-[44px] cursor-pointer">
          <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
            সংখ্যা (0-9) বাংলা অঙ্কে (০-৯) বদলাও
          </span>
          <input
            type="checkbox"
            checked={convertDigits}
            onChange={(e) => setConvertDigits(e.target.checked)}
            className="w-5 h-5 accent-teal-700 dark:accent-teal-500 rounded"
          />
        </label>

        <div>
          <label
            htmlFor="bijoy-out"
            className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
          >
            ইউনিকোড ফলাফল
          </label>
          <textarea
            id="bijoy-out"
            readOnly
            value={result.text}
            placeholder="রূপান্তরিত ইউনিকোড লেখা এখানে দেখাবে..."
            className="w-full min-h-[140px] p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          {statusText && (
            <p className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              {statusText}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!result.text}
            className="min-h-[48px] px-4 rounded-2xl bg-slate-900 dark:bg-teal-500 text-white dark:text-slate-950 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-45 active:scale-[0.98] transition-transform"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'কপি হয়েছে' : 'কপি'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (result.text) onSendToEditor(result.text);
            }}
            disabled={!result.text}
            className="min-h-[48px] px-4 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-45 active:scale-[0.98] transition-transform"
          >
            <Plus className="w-4 h-4" />
            PDF-এর লেখায় যোগ করো
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowCustom((v) => !v)}
            className="w-full min-h-[44px] flex items-center justify-between text-sm font-semibold text-slate-800 dark:text-slate-200"
          >
            <span>কাস্টম ম্যাপ (যুক্তাক্ষর যোগ করুন)</span>
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform ${
                showCustom ? 'rotate-180' : ''
              }`}
            />
          </button>
          {showCustom && (
            <div className="mt-2 space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                প্রতি লাইনে একটি: বিজয়-চিহ্ন=ইউনিকোড। যেমন: <code className="font-mono">Î=ত্র</code> (কোনো চিহ্ন অপরিচিত বা ভুল দেখালে এখানে নিজে ঠিক করে দিন; এটি ব্রাউজারে সংরক্ষিত থাকবে)
              </p>
              <textarea
                value={customMap}
                onChange={(e) => onChangeCustomMap(e.target.value)}
                placeholder="¶=ক্ষ"
                className="w-full min-h-[96px] p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
