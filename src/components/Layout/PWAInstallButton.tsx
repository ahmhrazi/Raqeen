import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import type { LanguageCode } from '../../../shared/types.ts';
import { usePWAInstall } from '../../lib/usePWA.ts';

export const PWAInstallButton: React.FC<{ uiLang: LanguageCode }> = ({ uiLang }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSHint, setShowIOSHint] = useState(false);
  const dict = t(uiLang);

  if (isInstalled) return null;
  if (!isInstallable && !isIOS) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            void install();
          } else {
            setShowIOSHint((v) => !v);
          }
        }}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5 text-teal-600" />
        <span className="hidden sm:inline">{dict.installApp}</span>
      </button>

      {showIOSHint && isIOS && (
        <div className="absolute end-0 top-10 z-40 w-64 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
          {uiLang === 'ar'
            ? 'لتثبيت التطبيق على iOS: اضغط زر المشاركة ثم اختر "إضافة إلى الشاشة الرئيسية".'
            : 'To install on iOS: tap Share in Safari, then select "Add to Home Screen".'}
        </div>
      )}
    </div>
  );
};
