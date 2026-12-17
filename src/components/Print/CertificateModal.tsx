import React, { useState } from 'react';
import { Award, Check, Printer, Star, X } from 'lucide-react';
import type { LanguageCode } from '../../../shared/types.ts';
import { RaqenLogo } from '../Brand/RaqenLogo.tsx';

interface CertificateModalProps {
  open: boolean;
  studentName: string;
  activityTitle: string;
  templateName: string;
  score: number;
  accuracy: number;
  className?: string;
  subject?: string;
  uiLang: LanguageCode;
  onClose: () => void;
}

export const CertificateModal: React.FC<CertificateModalProps> = ({
  open,
  studentName: initialName,
  activityTitle,
  templateName,
  score,
  accuracy,
  className,
  subject,
  uiLang,
  onClose,
}) => {
  const isAr = uiLang === 'ar';
  const [name, setName] = useState(initialName || (isAr ? 'طالب متميز' : 'Distinguished Student'));
  const [editingName, setEditingName] = useState(false);

  if (!open) return null;

  const todayStr = new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', {
    dateStyle: 'long',
  }).format(new Date());

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-6 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-3xl rounded-3xl bg-white shadow-2xl dark:bg-slate-900 border border-slate-200 dark:border-slate-800 my-auto">
        {/* Modal Top Actions (no-print) */}
        <div className="no-print flex items-center justify-between border-b border-slate-100 p-4 sm:px-6 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isAr ? 'شهادة إنجاز وتفوق' : 'Certificate of Achievement'}
              </h3>
              <p className="text-xs text-slate-500">
                {isAr ? 'جاهزة للطباعة والحفظ كملف PDF' : 'Ready to print or save as PDF'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#6657E8] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#5748D6] transition cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>{isAr ? 'طباعة / حفظ PDF' : 'Print / Save PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Certificate Container (Rendered on screen & captured in Print) */}
        <div className="p-4 sm:p-8">
          <div
            id="printable-certificate"
            dir={isAr ? 'rtl' : 'ltr'}
            className="certificate-sheet relative mx-auto w-full rounded-2xl border-8 border-double border-amber-600/60 bg-gradient-to-b from-[#FFFDF8] via-white to-[#FDF8EE] p-6 sm:p-10 text-center shadow-inner text-slate-800"
            style={{ minHeight: '440px' }}
          >
            {/* Elegant Corner Ornaments */}
            <div className="absolute top-2.5 start-2.5 text-amber-600/40 font-mono text-xl select-none">❖</div>
            <div className="absolute top-2.5 end-2.5 text-amber-600/40 font-mono text-xl select-none">❖</div>
            <div className="absolute bottom-2.5 start-2.5 text-amber-600/40 font-mono text-xl select-none">❖</div>
            <div className="absolute bottom-2.5 end-2.5 text-amber-600/40 font-mono text-xl select-none">❖</div>

            {/* Header: Platform Logo & Crest */}
            <div className="flex items-center justify-between gap-4 border-b border-amber-600/20 pb-4">
              <RaqenLogo size="sm" variant="horizontal" uiLang={uiLang} />
              <div className="flex items-center gap-1 text-amber-500 font-bold text-xs uppercase tracking-wider">
                <Star className="h-4 w-4 fill-amber-500" />
                <Star className="h-4 w-4 fill-amber-500" />
                <Star className="h-4 w-4 fill-amber-500" />
              </div>
            </div>

            {/* Certificate Title */}
            <div className="my-5 space-y-1">
              <span className="inline-block rounded-full bg-amber-500/10 px-3.5 py-1 text-xs font-bold text-amber-700 tracking-wide">
                {isAr ? 'منصة راقين للأنشطة التفاعلية' : 'RAQEN Interactive Learning'}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#222B52] tracking-tight">
                {isAr ? 'شَهَادَةُ إِتْقَانٍ وَتَفَوُّق' : 'CERTIFICATE OF EXCELLENCE'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 font-medium">
                {isAr
                  ? 'تُمنح هذه الشهادة تقديراً للتميّز والجهد المبدع وإتمام النشاط بنجاح باهر'
                  : 'Presented in recognition of outstanding effort and successful activity mastery'}
              </p>
            </div>

            {/* Student Name */}
            <div className="my-6">
              <span className="text-xs text-slate-400 block mb-1">
                {isAr ? 'تُمنح للبطل المتميّز:' : 'Proudly presented to:'}
              </span>
              {editingName ? (
                <div className="no-print mx-auto flex max-w-sm items-center gap-2">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-amber-400 px-3 py-1.5 text-center text-lg font-extrabold text-[#6657E8] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setEditingName(false)}
                    className="rounded-lg bg-amber-600 p-2 text-white"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <h1
                  onClick={() => setEditingName(true)}
                  title={isAr ? 'اضغط لتعديل الاسم قبل الطباعة' : 'Click to edit name'}
                  className="mx-auto inline-block border-b-2 border-dashed border-amber-500/60 pb-1 text-2xl sm:text-3xl font-extrabold text-[#6657E8] hover:opacity-80 transition cursor-pointer"
                >
                  {name}
                </h1>
              )}
            </div>

            {/* Activity and Accomplishment info */}
            <p className="mx-auto max-w-xl text-sm leading-relaxed text-slate-700">
              {isAr ? (
                <>
                  لاجتيازه بتفوّق نشاط <strong className="font-extrabold text-[#222B52]">{activityTitle}</strong>
                  {templateName && <span> (قالب: {templateName})</span>}
                  {className && <span> ضمن فصل <strong className="text-[#222B52]">{className}</strong></span>}
                  {subject && <span> في مادة <strong className="text-[#222B52]">{subject}</strong></span>}.
                </>
              ) : (
                <>
                  For successfully completing <strong className="font-extrabold text-[#222B52]">{activityTitle}</strong>
                  {className && <span> in <strong className="text-[#222B52]">{className}</strong></span>}
                  {subject && <span> ({subject})</span>}.
                </>
              )}
            </p>

            {/* Metrics Badges */}
            <div className="my-6 flex flex-wrap items-center justify-center gap-4 sm:gap-6">
              <div className="rounded-xl border border-amber-300 bg-amber-50/70 px-4 py-2 text-center shadow-xs">
                <span className="block text-[11px] font-semibold text-amber-800">
                  {isAr ? 'نسبة الإتقان' : 'Accuracy'}
                </span>
                <span className="text-xl font-extrabold text-emerald-600 tabular-nums">
                  {accuracy}%
                </span>
              </div>

              <div className="rounded-xl border border-amber-300 bg-amber-50/70 px-4 py-2 text-center shadow-xs">
                <span className="block text-[11px] font-semibold text-amber-800">
                  {isAr ? 'مجموع النقاط' : 'Score'}
                </span>
                <span className="text-xl font-extrabold text-[#6657E8] tabular-nums">
                  {score}
                </span>
              </div>

              <div className="rounded-xl border border-amber-300 bg-amber-50/70 px-4 py-2 text-center shadow-xs">
                <span className="block text-[11px] font-semibold text-amber-800">
                  {isAr ? 'تاريخ الإنجاز' : 'Date'}
                </span>
                <span className="text-xs font-bold text-slate-700">
                  {todayStr}
                </span>
              </div>
            </div>

            {/* Bottom Footer: Official Gold Seal & Teacher Signature */}
            <div className="mt-8 flex items-end justify-between border-t border-amber-600/20 pt-4 text-xs">
              <div className="text-start">
                <span className="block text-slate-400">{isAr ? 'المعلم المشرف' : 'Educator / Teacher'}</span>
                <span className="font-bold text-slate-700">منصة راقين التفاعلية</span>
              </div>

              {/* Gold Verification Stamp */}
              <div className="flex flex-col items-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-amber-500 bg-amber-500/10 p-1 text-amber-700 shadow-xs">
                  <Award className="h-7 w-7 text-amber-600" />
                </div>
                <span className="mt-1 text-[10px] font-bold text-amber-800 tracking-wider">
                  {isAr ? 'معتمد رسمي' : 'VERIFIED'}
                </span>
              </div>

              <div className="text-end">
                <span className="block text-slate-400">{isAr ? 'الرقم المرجعي' : 'Ref Code'}</span>
                <span className="font-mono text-slate-700 font-bold">
                  RQN-{Math.abs(score * 31 + accuracy).toString(36).toUpperCase().padStart(6, 'X')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
