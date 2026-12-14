import React, { useEffect, useState } from 'react';
import { CreditCard, Info, Receipt } from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import type { InvoiceRecord, LanguageCode, SubscriptionPlan, UserProfile } from '../../../shared/types.ts';

interface BillingViewProps {
  uiLang: LanguageCode;
  user: UserProfile;
  activitiesCount: number;
  classroomsCount: number;
}

export const BillingView: React.FC<BillingViewProps> = ({
  uiLang,
  user,
  activitiesCount,
  classroomsCount,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/v1/billing/plans')
      .then((r) => r.json())
      .then((data: { plans?: SubscriptionPlan[]; invoices?: InvoiceRecord[] }) => {
        if (data.plans) setPlans(data.plans);
        if (data.invoices) setInvoices(data.invoices);
      })
      .catch(() => {});
  }, []);

  const handleSelectPlan = async (planId: SubscriptionPlan['id']) => {
    setLoadingPlan(planId);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/v1/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'QalamPlay' },
        body: JSON.stringify({ planId }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      setStatusMessage(
        json.message ||
          json.error ||
          (isAr ? 'تم استلام طلب الباقة بنجاح.' : 'Checkout response received.'),
      );
    } catch {
      setStatusMessage(dict.errorGeneric);
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{dict.billingTitle}</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {isAr
            ? 'إدارة الباقة الحالية وحدود الاستخدام وسجل الفواتير.'
            : 'Compare educator tiers, review current workspace usage, and inspect payment provider readiness.'}
        </p>
      </div>

      {/* Current Usage Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">{isAr ? 'الباقة الحالية' : 'Current Plan'}</div>
          <div className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
            {user.planTier === 'free'
              ? isAr
                ? 'الباقة الأساسية'
                : 'Starter Educator'
              : user.planTier === 'educator_pro'
                ? isAr
                  ? 'المعلم المحترف'
                  : 'Educator Pro'
                : isAr
                  ? 'باقة المدارس والمؤسسات'
                  : 'School & Institution'}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">{isAr ? 'الأنشطة المحفوظة' : 'Activities Created'}</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-white">
            {activitiesCount}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">{isAr ? 'الفصول الدراسية' : 'Active Classrooms'}</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-white">
            {classroomsCount}
          </div>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* 3-Tier Plan Comparison */}
      <div className="grid gap-5 lg:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = user.planTier === plan.id;
          return (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-2xl border p-6 ${
                plan.id === 'educator_pro'
                  ? 'border-teal-600 bg-white dark:border-teal-500 dark:bg-slate-900'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isAr ? plan.nameAr : plan.nameEn}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {isAr ? plan.audienceAr : plan.audienceEn}
                </p>

                <div className="mt-5 flex items-baseline gap-1">
                  <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums dark:text-white">
                    ${plan.monthlyPriceUsd}
                  </span>
                  <span className="text-xs text-slate-500">/ {isAr ? 'شهرياً' : 'month'}</span>
                </div>

                <dl className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">{isAr ? 'حد الأنشطة' : 'Activities'}</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                      {plan.activityLimit === 'unlimited' ? (isAr ? 'غير محدود' : 'Unlimited') : plan.activityLimit}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">{isAr ? 'الفصول الدراسية' : 'Classrooms'}</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                      {plan.classLimit === 'unlimited' ? (isAr ? 'غير محدود' : 'Unlimited') : plan.classLimit}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">{isAr ? 'توليد الذكاء الاصطناعي' : 'AI Generations / mo'}</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                      {plan.aiGenerationsPerMonth === 'unlimited'
                        ? isAr
                          ? 'غير محدود'
                          : 'Unlimited'
                        : plan.aiGenerationsPerMonth}
                    </dd>
                  </div>
                </dl>
              </div>

              <button
                type="button"
                disabled={isCurrent || loadingPlan === plan.id}
                onClick={() => handleSelectPlan(plan.id)}
                className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                  isCurrent
                    ? 'border border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800'
                    : 'bg-teal-600 text-white hover:bg-teal-700'
                }`}
              >
                <CreditCard className="h-3.5 w-3.5" />
                {isCurrent
                  ? isAr
                    ? 'الباقة النشطة'
                    : 'Current Tier'
                  : isAr
                    ? 'اختيار الباقة'
                    : 'Select Plan'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Invoice History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Receipt className="h-4 w-4 text-teal-600" />
          {isAr ? 'سجل الفواتير والمدفوعات' : 'Invoice History'}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                <th className="py-2 text-start font-semibold">{isAr ? 'رقم الفاتورة' : 'Invoice'}</th>
                <th className="py-2 text-start font-semibold">{isAr ? 'التاريخ' : 'Date'}</th>
                <th className="py-2 text-start font-semibold">{isAr ? 'الباقة' : 'Plan'}</th>
                <th className="py-2 text-end font-semibold">{isAr ? 'المبلغ' : 'Amount'}</th>
                <th className="py-2 text-end font-semibold">{isAr ? 'الحالة' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="py-2.5 font-mono text-xs font-semibold">{inv.id}</td>
                  <td className="py-2.5 font-mono text-xs text-slate-500 tabular-nums">{inv.date}</td>
                  <td className="py-2.5 text-xs">{inv.planName}</td>
                  <td className="py-2.5 text-end font-mono text-xs tabular-nums">${inv.amountUsd}</td>
                  <td className="py-2.5 text-end text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {inv.status === 'paid'
                      ? isAr
                        ? 'مدفوعة'
                        : 'Paid'
                      : inv.status === 'pending'
                        ? isAr
                          ? 'قيد الانتظار'
                          : 'Pending'
                        : isAr
                          ? 'غير مفعّلة'
                          : 'Unconfigured'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
