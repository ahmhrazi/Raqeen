import React, { useState } from 'react';
import { Building2, HardDriveDownload, LogIn, LogOut, RefreshCw, ShieldCheck, UserCheck } from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import type { LanguageCode, UserProfile, UserRole } from '../../../shared/types.ts';

interface AuthSettingsViewProps {
  uiLang: LanguageCode;
  user: UserProfile;
  isOnline: boolean;
  cachedCount: number;
  pendingSyncCount: number;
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
  onSignOut: () => Promise<void>;
  onSwitchDemoRole: (role: UserRole) => void;
  onUpdateProfile: (patch: { displayName?: string; orgName?: string; language?: LanguageCode }) => Promise<void>;
  onSyncPendingOffline: () => Promise<void>;
}

const ALL_ROLES: UserRole[] = [
  'teacher',
  'student',
  'school_admin',
  'org_admin',
  'trainer',
  'content_creator',
  'parent',
];

export const AuthSettingsView: React.FC<AuthSettingsViewProps> = ({
  uiLang,
  user,
  isOnline,
  cachedCount,
  pendingSyncCount,
  onGoogleSignIn,
  onLocalLogin,
  onLocalRegister,
  onPasswordRecover,
  onSignOut,
  onSwitchDemoRole,
  onUpdateProfile,
  onSyncPendingOffline,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';

  const [authTab, setAuthTab] = useState<'login' | 'register' | 'recover'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('teacher');
  const [orgName, setOrgName] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Profile / Org edit
  const [editName, setEditName] = useState(user.displayName);
  const [editOrg, setEditOrg] = useState(user.orgName ?? '');

  const runAction = async (fn: () => Promise<void>) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : dict.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{dict.navSettings}</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {isAr
            ? 'إدارة الحساب والمؤسسة والأدوار والمزامنة دون اتصال.'
            : 'Manage your educator account, Google or local credentials, tenant organization, and offline sync.'}
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Account & Sign In Card */}
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src={user.avatarUrl || '/src/assets/images/avatar_educator_demo_1797273140905.jpg'}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="h-12 w-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
              />
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{user.displayName}</h3>
                <p className="text-xs text-slate-500">
                  {dict.roles[user.role]} · {user.isDemo ? dict.demoMode : user.email}
                </p>
              </div>
            </div>
            {!user.isDemo && (
              <button
                type="button"
                onClick={() => runAction(onSignOut)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                {dict.signOut}
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              runAction(async () => {
                await onGoogleSignIn();
                setStatusMsg(isAr ? 'تم تسجيل الدخول بحساب Google بنجاح.' : 'Signed in with Google.');
              })
            }
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <ShieldCheck className="h-4 w-4 text-teal-600" />
            {isAr ? 'تسجيل الدخول عبر Google' : 'Continue with Google'}
          </button>

          {/* Local Email/Password Tabs */}
          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="mb-4 flex gap-2">
              {(['login', 'register', 'recover'] as const).map((tabKey) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setAuthTab(tabKey)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    authTab === tabKey
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {tabKey === 'login'
                    ? isAr
                      ? 'دخول'
                      : 'Sign In'
                    : tabKey === 'register'
                      ? isAr
                        ? 'حساب جديد'
                        : 'Register'
                      : isAr
                        ? 'استعادة كلمة المرور'
                        : 'Reset Password'}
                </button>
              ))}
            </div>

            {authTab === 'login' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await onLocalLogin(email, password);
                    setStatusMsg(isAr ? 'تم تسجيل الدخول بنجاح.' : 'Signed in successfully.');
                  });
                }}
                className="space-y-3"
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isAr ? 'البريد الإلكتروني' : 'Email address'}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isAr ? 'كلمة المرور' : 'Password'}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {dict.signIn}
                </button>
              </form>
            )}

            {authTab === 'register' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await onLocalRegister({
                      email,
                      password,
                      displayName,
                      role,
                      orgName: orgName.trim() || undefined,
                      language: uiLang,
                    });
                    setStatusMsg(isAr ? 'تم إنشاء الحساب وتسجيل الدخول.' : 'Account created and signed in.');
                  });
                }}
                className="space-y-3"
              >
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={isAr ? 'الاسم الكامل' : 'Full name'}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isAr ? 'البريد الإلكتروني' : 'Email address'}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isAr ? 'كلمة المرور (8 أحرف على الأقل)' : 'Password (min 8 characters)'}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {dict.roles[r]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder={isAr ? 'اسم المدرسة / المؤسسة (اختياري)' : 'School / Org (optional)'}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  {isAr ? 'إنشاء حساب' : 'Create Account'}
                </button>
              </form>
            )}

            {authTab === 'recover' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    const msg = await onPasswordRecover(email);
                    setStatusMsg(msg);
                  });
                }}
                className="space-y-3"
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isAr ? 'أدخل بريدك الإلكتروني' : 'Enter your account email'}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  {isAr ? 'إرسال رابط الاستعادة' : 'Request Password Reset'}
                </button>
              </form>
            )}
          </div>
        </section>

        {/* Role Switcher, Organization & Offline Storage */}
        <div className="space-y-5">
          {/* Demo Role Preview Switcher */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <UserCheck className="h-4 w-4 text-teal-600" />
              {isAr ? 'تبديل الدور (وضع العرض التجريبي)' : 'Role Experience Switcher (Demo Mode)'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {isAr
                ? 'جرّب واجهة المنصة من منظور كل دور من الأدوار السبعة المعتمدة.'
                : 'Preview workspace controls across all 7 platform roles.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {ALL_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onSwitchDemoRole(r)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    user.role === r
                      ? 'border-teal-600 bg-teal-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {dict.roles[r]}
                </button>
              ))}
            </div>
          </section>

          {/* Organization & Profile Settings */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Building2 className="h-4 w-4 text-teal-600" />
              {isAr ? 'الملف الشخصي والمؤسسة التعليمية' : 'Profile & Organization'}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder={isAr ? 'الاسم' : 'Display Name'}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={editOrg}
                onChange={(e) => setEditOrg(e.target.value)}
                placeholder={isAr ? 'المدرسة أو المؤسسة' : 'School / Organization'}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                runAction(async () => {
                  await onUpdateProfile({ displayName: editName, orgName: editOrg });
                  setStatusMsg(isAr ? 'تم تحديث البيانات.' : 'Profile updated.');
                })
              }
              className="mt-3 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-800 hover:border-teal-500 dark:border-slate-700 dark:text-white"
            >
              {isAr ? 'حفظ التغييرات' : 'Save Profile'}
            </button>
          </section>

          {/* Offline Cache & Sync Controls */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <HardDriveDownload className="h-4 w-4 text-teal-600" />
              {isAr ? 'المزامنة والعمل دون اتصال' : 'Offline Cache & Sync'}
            </h3>
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
              <div className="space-y-1 tabular-nums">
                <div>
                  {isAr ? 'الأنشطة المحفوظة محلياً:' : 'Cached offline activities:'}{' '}
                  <strong className="font-mono">{cachedCount}</strong>
                </div>
                <div>
                  {isAr ? 'نتائج بانتظار المزامنة:' : 'Pending submissions to sync:'}{' '}
                  <strong className="font-mono">{pendingSyncCount}</strong>
                </div>
              </div>
              <button
                type="button"
                disabled={!isOnline || pendingSyncCount === 0}
                onClick={() =>
                  runAction(async () => {
                    await onSyncPendingOffline();
                    setStatusMsg(isAr ? 'تمت مزامنة النتائج المعلقة.' : 'Pending offline submissions synced.');
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 disabled:opacity-40 dark:border-slate-700 dark:text-white"
              >
                <RefreshCw className="h-3.5 w-3.5 text-teal-600" />
                {dict.syncNow}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
