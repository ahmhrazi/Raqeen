import React, { useMemo, useState } from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import { generateWordSearchGrid } from '../../../shared/gameLogic.ts';
import { t } from '../../../shared/i18n.ts';
import { getTemplateById } from '../../../shared/templates.ts';
import type { Activity, LanguageCode } from '../../../shared/types.ts';

interface PrintableWorksheetViewProps {
  activity: Activity;
  uiLang: LanguageCode;
  onBack: () => void;
}

export const PrintableWorksheetView: React.FC<PrintableWorksheetViewProps> = ({
  activity,
  uiLang,
  onBack,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';
  const [includeAnswerKey, setIncludeAnswerKey] = useState(true);

  const tpl = getTemplateById(activity.templateId);
  const { content } = activity;

  const wordGrid = useMemo(() => {
    if (content.wordItems.length === 0) return null;
    return generateWordSearchGrid(content.wordItems, activity.language, 77);
  }, [activity.language, content.wordItems]);

  return (
    <div className="space-y-6">
      {/* Screen-only toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            {dict.backToLibrary}
          </button>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">{dict.printableTitle}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={includeAnswerKey}
              onChange={(e) => setIncludeAnswerKey(e.target.checked)}
            />
            {dict.showAnswerKey}
          </label>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <Printer className="h-4 w-4" />
            {dict.printPdf}
          </button>
        </div>
      </div>

      {/* Print-ready Worksheet */}
      <article
        dir={activity.language === 'ar' ? 'rtl' : 'ltr'}
        className="print-only-sheet mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-8 text-slate-900 shadow-sm"
      >
        <header className="border-b-2 border-slate-900 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {activity.language === 'ar' || isAr ? 'ورقة عمل قلم بلاي' : 'QalamPlay Worksheet'} · {activity.subject} · {activity.gradeLevel}
              </p>
              <h1 className="mt-1 text-2xl font-bold">{activity.title}</h1>
              {activity.description && <p className="mt-1 text-sm text-slate-600">{activity.description}</p>}
            </div>
            <div className="text-xs text-slate-500">
              {activity.language === 'ar' ? tpl.nameAr : tpl.nameEn}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-6 text-sm">
            <div className="border-b border-slate-400 pb-1">
              {activity.language === 'ar' ? 'اسم الطالب:' : 'Student Name:'}
            </div>
            <div className="border-b border-slate-400 pb-1">
              {activity.language === 'ar' ? 'التاريخ / الصف:' : 'Date / Class:'}
            </div>
          </div>
        </header>

        <div className="mt-6 space-y-6">
          {content.questions.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                {activity.language === 'ar' ? 'أولاً: أسئلة الاختيار من متعدد' : 'Part 1: Multiple Choice Questions'}
              </h2>
              {content.questions.map((q, idx) => (
                <div key={q.id} className="space-y-2 border-b border-slate-100 pb-3">
                  <div className="font-semibold">
                    {idx + 1}. {q.prompt}
                  </div>
                  <div className="grid grid-cols-2 gap-2 ps-5 text-sm">
                    {q.options.map((opt, oi) => (
                      <div key={oi} className="flex items-center gap-2">
                        <span className="inline-block h-3.5 w-3.5 rounded-full border border-slate-500" />
                        <span>{opt}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          )}

          {content.pairs.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                {activity.language === 'ar' ? 'المطابقة بين العمودين' : 'Match Terms to Definitions'}
              </h2>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="space-y-2">
                  {content.pairs.map((p, i) => (
                    <div key={p.id} className="rounded border border-slate-200 p-2 font-semibold">
                      {i + 1}. {p.term}
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  {[...content.pairs].reverse().map((p, i) => (
                    <div key={p.id} className="rounded border border-slate-200 p-2">
                      {String.fromCharCode(65 + i)}. {p.match}
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {content.groups.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                {activity.language === 'ar' ? 'صنّف العناصر التالية في مجموعاتها' : 'Sort Items into Categories'}
              </h2>
              <p className="rounded border border-slate-200 bg-slate-50 p-3 text-sm">
                {content.groups.flatMap((g) => g.items).join(' · ')}
              </p>
              <div className="grid gap-4 sm:grid-cols-3">
                {content.groups.map((g) => (
                  <div key={g.id} className="min-h-[110px] rounded border border-slate-300 p-3">
                    <div className="border-b border-slate-200 pb-1 text-sm font-bold">{g.name}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {content.clozeItems.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                {activity.language === 'ar' ? 'أكمل الفراغات' : 'Fill in the Blanks'}
              </h2>
              {content.clozeItems.map((cl, i) => (
                <div key={cl.id} className="text-sm">
                  {i + 1}. {cl.sentence.replace(/___/g, '____________')}
                </div>
              ))}
            </section>
          )}

          {wordGrid && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                {activity.language === 'ar' ? 'شبكة البحث عن الكلمات' : 'Word Search Puzzle'}
              </h2>
              <div className="grid gap-6 sm:grid-cols-[auto_1fr]">
                <table className="border-collapse font-mono text-xs">
                  <tbody>
                    {wordGrid.grid.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, c) => (
                          <td
                            key={c}
                            className="h-6 w-6 border border-slate-300 text-center font-bold"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="space-y-1.5 text-xs">
                  <div className="font-bold">{activity.language === 'ar' ? 'الكلمات والتلميحات:' : 'Clues:'}</div>
                  {content.wordItems.map((w, i) => (
                    <div key={w.id}>
                      {i + 1}. {w.clue} ({w.word.length})
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {content.equations.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                {activity.language === 'ar' ? 'بناء المعادلات' : 'Equation Challenges'}
              </h2>
              {content.equations.map((eq, i) => (
                <div key={eq.id} className="rounded border border-slate-200 p-3 text-sm">
                  <div>
                    {i + 1}. {eq.prompt} ({activity.language === 'ar' ? 'الهدف:' : 'Target:'}{' '}
                    <strong className="font-mono">{eq.targetResult}</strong>)
                  </div>
                  <div className="mt-1 font-mono text-xs text-slate-500">
                    {activity.language === 'ar' ? 'البطاقات:' : 'Tiles:'} {eq.availableTiles.join('  ')}
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>

        {/* Page-Break Answer Key */}
        {includeAnswerKey && (
          <section className="page-break-before mt-10 border-t-2 border-dashed border-slate-400 pt-6">
            <h2 className="text-base font-bold text-slate-900">
              {activity.language === 'ar' ? 'نموذج الإجابة للمعلم' : 'Teacher Answer Key'}
            </h2>
            <div className="mt-3 space-y-2 text-xs text-slate-700">
              {content.questions.map((q, i) => (
                <div key={q.id}>
                  <strong>{activity.language === 'ar' ? `س${i + 1}:` : `Q${i + 1}:`}</strong> {q.options[q.correctIndex]}
                  {q.explanation ? ` — ${q.explanation}` : ''}
                </div>
              ))}
              {content.pairs.map((p, i) => (
                <div key={p.id}>
                  <strong>{activity.language === 'ar' ? `مطابقة ${i + 1}:` : `Pair ${i + 1}:`}</strong> {p.term} → {p.match}
                </div>
              ))}
              {content.groups.map((g) => (
                <div key={g.id}>
                  <strong>{g.name}:</strong> {g.items.join('، ')}
                </div>
              ))}
              {content.clozeItems.map((c, i) => (
                <div key={c.id}>
                  <strong>{activity.language === 'ar' ? `فراغ ${i + 1}:` : `Blank ${i + 1}:`}</strong> {c.answers.join('، ')}
                </div>
              ))}
              {content.wordItems.map((w, i) => (
                <div key={w.id}>
                  <strong>{activity.language === 'ar' ? `كلمة ${i + 1}:` : `Word ${i + 1}:`}</strong> {w.word}
                </div>
              ))}
              {content.equations.map((eq, i) => (
                <div key={eq.id}>
                  <strong>{activity.language === 'ar' ? `معادلة ${i + 1}:` : `Eq ${i + 1}:`}</strong> {eq.solutionExpression} = {eq.targetResult}
                </div>
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  );
};
