import React, { useEffect, useState } from 'react';
import { KeyRound, LogIn, ShieldCheck, UserPlus, X } from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import { SELF_REGISTER_ROLES } from '../../../shared/permissions.ts';
import type { LanguageCode, UserRole } from '../../../shared/types.ts';
import { RaqenLogo } from '../Brand/RaqenLogo.tsx';
import { RaqenMascot } from '../Brand/RaqenMascot.tsx';
import { formatAuthErrorMessage } from '../../lib/firebase.ts';

interface AuthGateModalProps {
  open: boolean;
  initialTab?: 'login' | 'register';
  uiLang: LanguageCode;
  contextHintAr?: string;
  contextHintEn?: string;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onLocalLogin: (email: string, password: string) => Promise<void>;
  onLocalRegister: (input: {
    email: string;
    password: string;
    displayName: string;
    role: UserRole;
    orgName?: string;
    language: LanguageCode;
  }) => Promise<void>;
  onPasswordRecover: (email: string) => Promise<string>;
}

export const AuthGateModal: React.FC<AuthGateModalProps> = ({
  open,
  initialTab = 'login',
  uiLang,
  contextHintAr,
  contextHintEn,
  onClose,
  onGoogleSignIn,
  onLocalLogin,
  onLocalRegister,
  onPasswordRecover,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';

  const [tab, setTab] = useState<'login' | 'register' | 'recover'>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('teacher');
  const [orgName, setOrgName] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setErrorMsg(null);
      setStatusMsg(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const runAction = async (fn: () => Promise<void>) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setErrorMsg(formatAuthErrorMessage(err, isAr));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="raqen-auth-gate-title"
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#222B52]/55 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-[#E6E8F0] bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Top Accent Banner */}
        <div className="flex items-center justify-between border-b border-[#E6E8F0] bg-[#F4F5FA]/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <RaqenLogo size="sm" variant="horizontal" uiLang={uiLang} />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق نافذة تسجيل الدخول' : 'Close sign-in dialog'}
            className="rounded-xl p-1.5 text-[#69718B] hover:bg-white hover:text-[#222B52] dark:hover:bg-slate-800 dark:hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Mascot & Context Message */}
          <div className="flex items-center gap-4 rounded-2xl border border-[#E6E8F0] bg-[#EEEAFE]/45 p-3.5 dark:border-slate-800 dark:bg-[#6657E8]/10">
            <RaqenMascot pose="welcome" size={56} className="shrink-0" />
            <div className="min-w-0">
              <h2 id="raqen-auth-gate-title" className="text-base font-extrabold text-[#222B52] dark:text-white">
                {isAr ? 'سجّل الدخول للمتابعة في راقين' : 'Sign in to continue in RAQEN'}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#69718B] dark:text-slate-300">
                {isAr
                  ? contextHintAr || 'لحفظ أنشطتك وفصولك ونتائجك ومزامنتها بأمان حسب صلاحيات حسابك.'
                  : contextHintEn || 'Save and manage your activities, classes, and results securely with your account role.'}
              </p>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#D95365]/30 bg-[#FF7185]/10 px-4 py-2.5 text-xs font-semibold text-[#D95365]"
            >
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="rounded-xl border border-[#209B76]/30 bg-[#23B99A]/10 px-4 py-2.5 text-xs font-semibold text-[#209B76]">
              {statusMsg}
            </div>
          )}

          {/* Google SSO */}
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              runAction(async () => {
                await onGoogleSignIn();
                onClose();
              })
            }
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#E6E8F0] bg-white px-4 py-2.5 text-sm font-bold text-[#222B52] hover:border-[#6657E8] hover:bg-[#F4F5FA] dark:border-slate-700 dark:bg-slate-800 dark:text-white transition cursor-pointer disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4 text-[#6657E8]" />
            <span>{isAr ? 'المتابعة عبر حساب Google' : 'Continue with Google'}</span>
          </button>

          <div className="relative flex items-center justify-center">
            <span className="h-px w-full bg-[#E6E8F0] dark:bg-slate-800" />
            <span className="absolute bg-white px-3 text-[11px] font-medium text-[#69718B] dark:bg-slate-900">
              {isAr ? 'أو بالبريد الإلكتروني' : 'or with email'}
            </span>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#E6E8F0] bg-[#F4F5FA] p-1 dark:border-slate-800 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setErrorMsg(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                tab === 'login'
                  ? 'bg-white text-[#6657E8] shadow-xs dark:bg-slate-900 dark:text-[#A79CFC]'
                  : 'text-[#69718B] hover:text-[#222B52] dark:text-slate-300'
              }`}
            >
              {dict.signIn}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setErrorMsg(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                tab === 'register'
                  ? 'bg-white text-[#6657E8] shadow-xs dark:bg-slate-900 dark:text-[#A79CFC]'
                  : 'text-[#69718B] hover:text-[#222B52] dark:text-slate-300'
              }`}
            >
              {isAr ? 'إنشاء حساب' : 'Create Account'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('recover');
                setErrorMsg(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                tab === 'recover'
                  ? 'bg-white text-[#6657E8] shadow-xs dark:bg-slate-900 dark:text-[#A79CFC]'
                  : 'text-[#69718B] hover:text-[#222B52] dark:text-slate-300'
              }`}
            >
              {isAr ? 'استعادة المرور' : 'Reset'}
            </button>
          </div>

          {tab === 'login' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(async () => {
                  await onLocalLogin(email, password);
                  onClose();
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#222B52] dark:text-slate-200">
                  {isAr ? 'البريد الإلكتروني' : 'Email'}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@school.edu"
                  className="w-full rounded-xl border border-[#E6E8F0] bg-[#F4F5FA] px-3.5 py-2.5 text-sm text-[#222B52] focus:border-[#6657E8] focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#222B52] dark:text-slate-200">
                  {isAr ? 'كلمة المرور' : 'Password'}
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#E6E8F0] bg-[#F4F5FA] px-3.5 py-2.5 text-sm text-[#222B52] focus:border-[#6657E8] focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6657E8] px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#5748D6] disabled:opacity-50 cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                <span>{busy ? dict.loading : dict.signIn}</span>
              </button>
            </form>
          )}

          {tab === 'register' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(async () => {
                  await onLocalRegister({
                    email,
                    password,
                    displayName,
                    role,
                    orgName: orgName.trim() || undefined,
                    language: uiLang,
                  });
                  onClose();
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#222B52] dark:text-slate-200">
                  {isAr ? 'الاسم الكامل' : 'Full Name'}
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={isAr ? 'مثال: أ. محمد الحربي أو الطالب سيف' : 'Full name'}
                  className="w-full rounded-xl border border-[#E6E8F0] bg-[#F4F5FA] px-3.5 py-2.5 text-sm text-[#222B52] focus:border-[#6657E8] focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#222B52] dark:text-slate-200">
                    {isAr ? 'البريد الإلكتروني' : 'Email'}
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@school.edu"
                    className="w-full rounded-xl border border-[#E6E8F0] bg-[#F4F5FA] px-3 py-2 text-sm text-[#222B52] focus:border-[#6657E8] focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#222B52] dark:text-slate-200">
                    {isAr ? 'كلمة المرور (8+ أحرف)' : 'Password (8+ chars)'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-[#E6E8F0] bg-[#F4F5FA] px-3 py-2 text-sm text-[#222B52] focus:border-[#6657E8] focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#222B52] dark:text-slate-200">
                    {dict.roleLabel}
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full rounded-xl border border-[#E6E8F0] bg-[#F4F5FA] px-3 py-2 text-xs font-semibold text-[#222B52] focus:border-[#6657E8] focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {SELF_REGISTER_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {dict.roles[r]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#222B52] dark:text-slate-200">
                    {isAr ? 'المدرسة / المؤسسة (اختياري)' : 'School / Org (optional)'}
                  </label>
                  <input
                    type="text"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder={isAr ? 'اسم المدرسة' : 'School name'}
                    className="w-full rounded-xl border border-[#E6E8F0] bg-[#F4F5FA] px-3 py-2 text-xs text-[#222B52] focus:border-[#6657E8] focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-[#69718B] dark:text-slate-400">
                {role === 'student' || role === 'parent'
                  ? isAr
                    ? 'حساب الطالب وولي الأمر يفتح بوابة تعلم مبسطة وآمنة للانضمام واللعب ومتابعة النتائج.'
                    : 'Student & Parent accounts open a simplified learning portal focused on joining activities and tracking scores.'
                  : isAr
                    ? 'أدوار المعلم والمدرب ومنشئ المحتوى تمنحك استوديو صناعة الأنشطة وإدارة الفصول.'
                    : 'Educator & creator roles unlock the Activity Studio, Classroom Management, and AI tools.'}
              </p>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6657E8] px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#5748D6] disabled:opacity-50 cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                <span>{busy ? dict.loading : isAr ? 'إنشاء الحساب والبدء' : 'Create Account & Start'}</span>
              </button>
            </form>
          )}

          {tab === 'recover' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(async () => {
                  const msg = await onPasswordRecover(email);
                  setStatusMsg(msg);
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#222B52] dark:text-slate-200">
                  {isAr ? 'البريد الإلكتروني المسجّل' : 'Registered Email'}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@school.edu"
                  className="w-full rounded-xl border border-[#E6E8F0] bg-[#F4F5FA] px-3.5 py-2.5 text-sm text-[#222B52] focus:border-[#6657E8] focus:bg-white focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6657E8] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#5748D6] disabled:opacity-50 cursor-pointer"
              >
                <KeyRound className="h-4 w-4" />
                <span>{isAr ? 'إرسال طلب الاستعادة' : 'Request Password Reset'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
