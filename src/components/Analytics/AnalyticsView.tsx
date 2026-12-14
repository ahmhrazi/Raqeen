import React, { useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, Clock, Download, Target, Trophy, Users } from 'lucide-react';
import { computeAnalyticsSummary } from '../../../shared/gameLogic.ts';
import { t } from '../../../shared/i18n.ts';
import { getTemplateById } from '../../../shared/templates.ts';
import type { Activity, Classroom, GameSubmission, LanguageCode } from '../../../shared/types.ts';

interface AnalyticsViewProps {
  uiLang: LanguageCode;
  activities: Activity[];
  classrooms: Classroom[];
  submissions: GameSubmission[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  uiLang,
  activities,
  classrooms,
  submissions,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';

  const [activityFilter, setActivityFilter] = useState<string>('all');
  const [classroomFilter, setClassroomFilter] = useState<string>('all');

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((sub) => {
      if (activityFilter !== 'all' && sub.activityId !== activityFilter) return false;
      if (classroomFilter !== 'all' && sub.classroomId !== classroomFilter) return false;
      return true;
    });
  }, [activityFilter, classroomFilter, submissions]);

  const summary = useMemo(() => computeAnalyticsSummary(filteredSubmissions), [filteredSubmissions]);

  const leaderboard = useMemo(() => {
    return [...filteredSubmissions]
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.durationMs - b.durationMs;
      })
      .slice(0, 10);
  }, [filteredSubmissions]);

  const activityAccuracyBreakdown = useMemo(() => {
    const map = new Map<string, { title: string; count: number; totalAcc: number }>();
    for (const sub of filteredSubmissions) {
      const prev = map.get(sub.activityId);
      map.set(sub.activityId, {
        title: sub.activityTitle,
        count: (prev?.count ?? 0) + 1,
        totalAcc: (prev?.totalAcc ?? 0) + sub.accuracy,
      });
    }
    return Array.from(map.entries()).map(([id, data]) => ({
      id,
      title: data.title,
      plays: data.count,
      avgAccuracy: Math.round(data.totalAcc / data.count),
    }));
  }, [filteredSubmissions]);

  const questionBreakdown = useMemo(() => {
    const qMap = new Map<string, { prompt: string; total: number; correct: number }>();
    for (const sub of filteredSubmissions) {
      for (const att of sub.attempts) {
        const key = att.prompt;
        const prev = qMap.get(key) ?? { prompt: att.prompt, total: 0, correct: 0 };
        prev.total += 1;
        if (att.isCorrect) prev.correct += 1;
        qMap.set(key, prev);
      }
    }
    return Array.from(qMap.values()).map((q) => ({
      ...q,
      accuracy: q.total > 0 ? Math.round((q.correct / q.total) * 100) : 0,
    }));
  }, [filteredSubmissions]);

  const handleExportCsv = () => {
    const header = isAr
      ? ['رقم المحاولة', 'الطالب', 'النشاط', 'القالب', 'النقاط', 'أقصى نقاط', 'الدقة %', 'الزمن (ثانية)', 'التاريخ']
      : ['Submission ID', 'Student', 'Activity', 'Template', 'Score', 'Max Score', 'Accuracy %', 'Duration (s)', 'Date'];
    const escapeCell = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = filteredSubmissions.map((s) =>
      [
        s.id,
        s.studentName,
        s.activityTitle,
        isAr ? getTemplateById(s.templateId).nameAr : getTemplateById(s.templateId).nameEn,
        s.score,
        s.maxScore,
        s.accuracy,
        Math.round(s.durationMs / 1000),
        s.createdAt,
      ]
        .map(escapeCell)
        .join(','),
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `qalamplay-results-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{dict.analyticsTitle}</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {isAr
              ? 'تحليل الدقة ولوحة المتصدرين والزمن المستغرق والأخطاء الشائعة على مستوى الطلاب والأسئلة.'
              : 'Track learner scores, leaderboards, mastery accuracy, time spent, and question-level error patterns.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label={isAr ? 'تصفية حسب النشاط' : 'Filter by activity'}
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">{isAr ? 'كل الأنشطة' : 'All Activities'}</option>
            {activities.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>

          <select
            aria-label={isAr ? 'تصفية حسب الفصل الدراسي' : 'Filter by classroom'}
            value={classroomFilter}
            onChange={(e) => setClassroomFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">{isAr ? 'كل الفصول' : 'All Classrooms'}</option>
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredSubmissions.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-teal-500 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <Download className="h-3.5 w-3.5 text-teal-600" />
            {dict.exportCsv}
          </button>
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{isAr ? 'إجمالي المحاولات' : 'Total Submissions'}</span>
            <Users className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums dark:text-white">
            {summary.totalPlays}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{dict.kpiAccuracy}</span>
            <Target className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums dark:text-white">
            {summary.avgAccuracy}%
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{isAr ? 'متوسط الزمن' : 'Avg. Duration'}</span>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums dark:text-white">
            {summary.avgDurationSec} {isAr ? 'ث' : 's'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{isAr ? 'نسبة الإتمام' : 'Completion Rate'}</span>
            <CheckCircle2 className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums dark:text-white">
            {summary.completionRate}%
          </div>
        </div>
      </div>

      {/* Wordwall Leaderboard */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Trophy className="h-4 w-4 text-amber-500" />
          {dict.leaderboardTitle}
        </h3>
        {leaderboard.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">{dict.noData}</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {leaderboard.map((entry, idx) => (
              <div key={entry.id} className="flex items-center justify-between gap-4 py-2.5 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono font-bold tabular-nums ${
                      idx === 0
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                        : idx === 1
                          ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                          : idx === 2
                            ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-900 dark:text-white">{entry.studentName}</div>
                    <div className="truncate text-[11px] text-slate-500">{entry.activityTitle}</div>
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums">
                  <span className="font-bold text-teal-700 dark:text-teal-400">
                    {entry.score} {isAr ? 'نقطة' : 'pts'}
                  </span>
                  <span className="text-slate-500">
                    {Math.round(entry.durationMs / 1000)} {isAr ? 'ث' : 's'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Accuracy Bar Chart & Common Mistakes */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <BarChart3 className="h-4 w-4 text-teal-600" />
            {isAr ? 'الدقة حسب النشاط' : 'Accuracy by Activity'}
          </h3>
          {activityAccuracyBreakdown.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">{dict.noData}</p>
          ) : (
            <div className="space-y-4">
              {activityAccuracyBreakdown.map((item) => (
                <div key={item.id}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                      {item.title}
                    </span>
                    <span className="shrink-0 font-mono font-bold text-teal-700 tabular-nums dark:text-teal-400">
                      {item.avgAccuracy}% ({item.plays})
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-teal-600 transition-all"
                      style={{ width: `${item.avgAccuracy}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">{dict.commonMistakes}</h3>
          {summary.commonMistakes.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              {isAr ? 'لا توجد أخطاء مسجلة في هذه التصفية.' : 'No missed items recorded in this filter.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.commonMistakes.map((err, i) => (
                <div key={i} className="flex items-start justify-between gap-4 py-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{err.prompt}</div>
                    <div className="mt-0.5 text-slate-500">
                      {isAr ? 'الإجابة المتوقعة:' : 'Expected:'}{' '}
                      <span className="font-semibold text-teal-700 dark:text-teal-400">{err.expectedAnswer}</span>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono font-bold text-rose-600 tabular-nums">
                    {err.missCount}×
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Question-Level Performance */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">{dict.questionPerformance}</h3>
        {questionBreakdown.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">{dict.noData}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                  <th className="py-2 text-start font-semibold">{isAr ? 'البند / السؤال' : 'Question / Item'}</th>
                  <th className="py-2 text-end font-semibold">{isAr ? 'الإجابات الصحيحة' : 'Correct'}</th>
                  <th className="py-2 text-end font-semibold">{dict.accuracy}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {questionBreakdown.map((q, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 text-xs font-medium text-slate-900 dark:text-white">{q.prompt}</td>
                    <td className="py-2.5 text-end font-mono text-xs text-slate-500 tabular-nums">
                      {q.correct}/{q.total}
                    </td>
                    <td className="py-2.5 text-end font-mono text-xs font-bold text-teal-600 tabular-nums dark:text-teal-400">
                      {q.accuracy}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Submission Log */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">{dict.recentResults}</h3>
        {filteredSubmissions.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">{dict.noData}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                  <th className="py-2 text-start font-semibold">{isAr ? 'المتعلم' : 'Learner'}</th>
                  <th className="py-2 text-start font-semibold">{isAr ? 'النشاط' : 'Activity'}</th>
                  <th className="py-2 text-start font-semibold">{isAr ? 'القالب' : 'Template'}</th>
                  <th className="py-2 text-end font-semibold">{dict.score}</th>
                  <th className="py-2 text-end font-semibold">{dict.accuracy}</th>
                  <th className="py-2 text-end font-semibold">{dict.time}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredSubmissions.map((sub) => {
                  const tpl = getTemplateById(sub.templateId);
                  return (
                    <tr key={sub.id}>
                      <td className="py-2.5 text-xs font-semibold text-slate-900 dark:text-white">
                        {sub.studentName}
                      </td>
                      <td className="py-2.5 text-xs text-slate-700 dark:text-slate-300">{sub.activityTitle}</td>
                      <td className="py-2.5 text-xs text-slate-500">{isAr ? tpl.nameAr : tpl.nameEn}</td>
                      <td className="py-2.5 text-end font-mono text-xs font-semibold tabular-nums dark:text-slate-200">
                        {sub.score}
                      </td>
                      <td className="py-2.5 text-end font-mono text-xs font-bold text-teal-600 tabular-nums dark:text-teal-400">
                        {sub.accuracy}%
                      </td>
                      <td className="py-2.5 text-end font-mono text-xs text-slate-500 tabular-nums">
                        {Math.round(sub.durationMs / 1000)} {isAr ? 'ث' : 's'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
