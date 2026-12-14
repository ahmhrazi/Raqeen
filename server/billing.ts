import type { InvoiceRecord, SubscriptionPlan } from '../shared/types.ts';

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    nameEn: 'Starter Educator',
    nameAr: 'الباقة الأساسية',
    audienceEn: 'For individual teachers & trial classrooms',
    audienceAr: 'للمعلمين الأفراد وتجربة الفصول',
    monthlyPriceUsd: 0,
    activityLimit: 15,
    classLimit: 3,
    aiGenerationsPerMonth: 10,
    offlineSync: true,
    printableExports: true,
  },
  {
    id: 'educator_pro',
    nameEn: 'Educator Pro',
    nameAr: 'باقة المعلم الاحترافية',
    audienceEn: 'For active teachers & independent trainers',
    audienceAr: 'للمعلمين النشطين والمدربين المستقلين',
    monthlyPriceUsd: 12,
    activityLimit: 'unlimited',
    classLimit: 'unlimited',
    aiGenerationsPerMonth: 150,
    offlineSync: true,
    printableExports: true,
  },
  {
    id: 'institution',
    nameEn: 'School & Institution',
    nameAr: 'باقة المدارس والمؤسسات',
    audienceEn: 'For schools, districts, & multi-teacher organizations',
    audienceAr: 'للمدارس والجامعات والمؤسسات التعليمية',
    monthlyPriceUsd: 49,
    activityLimit: 'unlimited',
    classLimit: 'unlimited',
    aiGenerationsPerMonth: 'unlimited',
    offlineSync: true,
    printableExports: true,
  },
];

export interface PaymentCheckoutResult {
  configured: boolean;
  provider: 'stripe' | 'unconfigured';
  status: 'requires_provider_config' | 'checkout_created';
  message: string;
}

export function createCheckoutIntent(planId: SubscriptionPlan['id']): PaymentCheckoutResult {
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);
  if (!plan) {
    throw new Error('خطة الاشتراك غير معروفة.');
  }
  if (plan.monthlyPriceUsd === 0) {
    return {
      configured: true,
      provider: 'unconfigured',
      status: 'checkout_created',
      message: 'الباقة الأساسية المجانية مفعّلة دون الحاجة إلى الدفع.',
    };
  }
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    return {
      configured: false,
      provider: 'unconfigured',
      status: 'requires_provider_config',
      message:
        'بوابة الدفع الإلكتروني غير مفعّلة بعد على الخادم (مفتاح STRIPE_SECRET_KEY غير مضبوط). لم يتم خصم أي مبلغ أو ترقية الحساب.',
    };
  }
  return {
    configured: true,
    provider: 'stripe',
    status: 'requires_provider_config',
    message: 'واجهة بوابة الدفع جاهزة للتأكيد الفعلي عبر Webhook.',
  };
}

export function getSampleInvoices(): InvoiceRecord[] {
  return [
    {
      id: 'INV-2026-001',
      date: '2026-12-01',
      planName: 'الباقة الأساسية (مجانية)',
      amountUsd: 0,
      status: 'paid',
    },
  ];
}
