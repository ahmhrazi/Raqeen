import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  HardDriveDownload,
  KeyRound,
  LogIn,
  LogOut,
  RefreshCw,
  Shield,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import {
  SELF_REGISTER_ROLES,
  canCreateActivities,
  canManageClassrooms,
  canManageUsers,
  canModerateContent,
  canUseAiAssistant,
  isPlatformAdminUser,
} from '../../../shared/permissions.ts';
import type { LanguageCode, UserProfile, UserRole } from '../../../shared/types.ts';
import { formatAuthErrorMessage } from '../../lib/firebase.ts';

interface AuthSettingsViewProps {
  uiLang: LanguageCode;
  user: UserProfile | null;
  hasPlatformAdmin: boolean;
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
  onClaimAdmin: (passcode?: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateProfile: (patch: {
    displayName?: string;
    orgName?: string;
    language?: LanguageCode;
  }) => Promise<void>;
  onSyncPendingOffline: () => Promise<void>;
}

export const AuthSettingsView: React.FC<AuthSettingsViewProps> = ({
  uiLang,
  user,
  hasPlatformAdmin,
  isOnline,
  cachedCount,
  pendingSyncCount,
  onGoogleSignIn,
  onLocalLogin,
  onLocalRegister,
  onPasswordRecover,
  onClaimAdmin,
  onSignOut,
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
  const [adminPasscode, setAdminPasscode] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Profile / Org edit
  const [editName, setEditName] = useState(user?.displayName ?? '');
  const [editOrg, setEditOrg] = useState(user?.orgName ?? '');

  useEffect(() => {
    setEditName(user?.displayName ?? '');
    setEditOrg(user?.orgName ?? '');
  }, [user?.displayName, user?.orgName]);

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

  const capabilities = [
    {
      label: isAr ? 'إنشاء وتعديل الأنشطة' : 'Create & Edit Activities',
      allowed: canCreateActivities(user),
    },
    {
      label: isAr ? 'إدارة الفصول والواجبات' : 'Manage Classrooms & Assignments',
      allowed: canManageClassrooms(user),
    },
    {
      label: isAr ? 'استخدام المساعد الذكي AI' : 'AI Teaching Assistant',
      allowed: canUseAiAssistant(user),
    },
    {
      label: isAr ? 'مراقبة المحتوى وإدارة المستخدمين' : 'Content Moderation & User Governance',
      allowed: canManageUsers(user) && canModerateContent(user),
    },
  ];

  const canShowClaimAdmin =
    Boolean(user) &&
    !isPlatformAdminUser(user) &&
    (!hasPlatformAdmin || user?.email.trim().toLowerCase() === 'abumahdi.harazi@gmail.com');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-[#222B52] dark:text-white">{dict.navSettings}</h2>
        <p className="mt-1 text-xs text-[#69718B] dark:text-slate-400">
          {isAr
            ? 'إدارة الحساب والمؤسسة والصلاحيات والمزامنة دون اتصال.'
            : 'Manage your account credentials, organization, permissions, and offline sync.'}
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[#D95365]/30 bg-[#FF7185]/10 px-4 py-3 text-xs font-semibold text-[#D95365]"
        >
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-[#209B76]/30 bg-[#23B99A]/10 px-4 py-3 text-xs font-semibold text-[#209B76]">
          {statusMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Account & Sign In Card */}
        <section className="space-y-5 rounded-2xl border border-[#E6E8F0] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          {user ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={user.avatarUrl || '/src/assets/images/avatar_educator_demo_1797273140905.jpg'}
                  alt={user.displayName}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-xl object-cover border border-[#E6E8F0] dark:border-slate-700"
                />
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-[#222B52] dark:text-white">
                    {user.displayName}
                  </h3>
                  <p className="truncate text-xs text-[#69718B]">
                    {dict.roles[user.role]}
                    {isPlatformAdminUser(user)
                      ? ` · ${isAr ? 'مشرف المنصة' : 'Platform Admin'}`
                      : ''}{' '}
                    · {user.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void runAction(onSignOut)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E6E8F0] px-3 py-1.5 text-xs font-semibold text-[#222B52] hover:border-[#D95365] hover:text-[#D95365] dark:border-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                {dict.signOut}
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-[#E6E8F0] bg-[#F4F5FA] p-4 text-xs text-[#69718B] dark:border-slate-800 dark:bg-slate-800/40">
              {isAr ? 'أنت غير مسجل الدخول حالياً.' : 'You are currently not signed in.'}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void runAction(async () => {
                await onGoogleSignIn();
                setStatusMsg(isAr ? 'تم تسجيل الدخول بحساب Google بنجاح.' : 'Signed in with Google.');
              })
            }
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#E6E8F0] bg-[#F4F5FA] px-4 py-2.5 text-sm font-semibold text-[#222B52] hover:border-[#6657E8] dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4 text-[#6657E8]" />
            {isAr ? 'تسجيل الدخول عبر Google' : 'Continue with Google'}
          </button>

          {/* Local Email/Password Tabs */}
          <div className="border-t border-[#E6E8F0] pt-4 dark:border-slate-800">
            <div className="mb-4 flex gap-2">
              {(['login', 'register', 'recover'] as const).map((tabKey) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setAuthTab(tabKey)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    authTab === tabKey
                      ? 'bg-[#6657E8] text-white'
                      : 'text-[#69718B] hover:bg-[#F4F5FA] dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {tabKey === 'login'
                    ? isAr
                      ? 'تبديل الحساب / دخول'
                      : 'Switch / Sign In'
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
                  void runAction(async () => {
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
                  className="w-full rounded-xl border border-[#E6E8F0] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isAr ? 'كلمة المرور' : 'Password'}
                  className="w-full rounded-xl border border-[#E6E8F0] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6657E8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5748D6] cursor-pointer"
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
                  void runAction(async () => {
                    await onLocalRegister({
                      email,
                      password,
                      displayName,
                      role,
                      orgName: orgName.trim() || undefined,
                      language: uiLang,
                    });
                    setStatusMsg(
                      isAr ? 'تم إنشاء الحساب وتسجيل الدخول.' : 'Account created and signed in.',
                    );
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
                  className="w-full rounded-xl border border-[#E6E8F0] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isAr ? 'البريد الإلكتروني' : 'Email address'}
                  className="w-full rounded-xl border border-[#E6E8F0] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isAr ? 'كلمة المرور (8 أحرف على الأقل)' : 'Password (min 8 characters)'}
                  className="w-full rounded-xl border border-[#E6E8F0] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="rounded-xl border border-[#E6E8F0] px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {SELF_REGISTER_ROLES.map((r) => (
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
                    className="rounded-xl border border-[#E6E8F0] px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-[#6657E8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5748D6] cursor-pointer"
                >
                  {isAr ? 'إنشاء حساب' : 'Create Account'}
                </button>
              </form>
            )}

            {authTab === 'recover' && (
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
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isAr ? 'أدخل بريدك الإلكتروني' : 'Enter your account email'}
                  className="w-full rounded-xl border border-[#E6E8F0] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-[#6657E8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5748D6] cursor-pointer"
                >
                  {isAr ? 'إرسال رابط الاستعادة' : 'Request Password Reset'}
                </button>
              </form>
            )}
          </div>
        </section>

        {/* Role Permissions Summary, Admin Bootstrap, Profile & Offline Storage */}
        <div className="space-y-5">
          {/* Active Role Permissions Card */}
          <section className="rounded-2xl border border-[#E6E8F0] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#222B52] dark:text-white">
              <Shield className="h-4 w-4 text-[#6657E8]" />
              {isAr ? 'صلاحيات حسابك الحالي' : 'Your Active Role Permissions'}
            </h3>
            <p className="mt-1 text-xs text-[#69718B]">
              {user
                ? isAr
                  ? `الدور المعتمد لحسابك هو: ${dict.roles[user.role]}. يتم تعيين صلاحيات الإدارة من لوحة المشرف العام فقط.`
                  : `Your assigned role is ${dict.roles[user.role]}. Administrative roles are granted strictly by platform governance.`
                : isAr
                  ? 'سجّل الدخول لعرض صلاحيات حسابك.'
                  : 'Sign in to inspect your account permissions.'}
            </p>
            <div className="mt-4 space-y-2">
              {capabilities.map((cap) => (
                <div
                  key={cap.label}
                  className="flex items-center justify-between rounded-xl border border-[#E6E8F0] bg-[#F4F5FA]/60 px-3.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <span className="font-semibold text-[#222B52] dark:text-slate-200">{cap.label}</span>
                  {cap.allowed ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[#209B76]">
                      <CheckCircle2 className="h-4 w-4" />
                      {isAr ? 'مفعّل' : 'Allowed'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#69718B]">
                      <XCircle className="h-4 w-4" />
                      {isAr ? 'غير متاح لهذا الدور' : 'Restricted'}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {canShowClaimAdmin && (
              <div className="mt-4 rounded-xl border border-[#6657E8]/30 bg-[#EEEAFE]/50 p-4 space-y-2.5 dark:bg-[#6657E8]/10">
                <div className="flex items-center gap-2 text-xs font-bold text-[#222B52] dark:text-white">
                  <KeyRound className="h-4 w-4 text-[#6657E8]" />
                  <span>
                    {isAr ? 'تفعيل صلاحية مشرف المنصة الأول' : 'Activate Initial Platform Admin'}
                  </span>
                </div>
                <p className="text-[11px] text-[#69718B] dark:text-slate-300">
                  {isAr
                    ? 'لم يتم تعيين مشرف عام بعد على هذا الخادم، يمكنك ترقية حسابك الحالي ليكون المشرف العام.'
                    : 'No platform administrator is configured yet. Promote this account as the initial platform admin.'}
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={adminPasscode}
                    onChange={(e) => setAdminPasscode(e.target.value)}
                    placeholder={isAr ? 'رمز التحقق (اختياري للإعداد الأول)' : 'Passcode (if configured)'}
                    className="flex-1 rounded-xl border border-[#E6E8F0] bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        await onClaimAdmin(adminPasscode || undefined);
                        setStatusMsg(
                          isAr
                            ? 'تم تفعيل صلاحية مشرف المنصة بنجاح.'
                            : 'Platform admin permissions activated.',
                        );
                      })
                    }
                    className="rounded-xl bg-[#6657E8] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#5748D6] cursor-pointer"
                  >
                    {isAr ? 'تفعيل الإشراف' : 'Activate Admin'}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Organization & Profile Settings */}
          {user && (
            <section className="rounded-2xl border border-[#E6E8F0] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#222B52] dark:text-white">
                <Building2 className="h-4 w-4 text-[#6657E8]" />
                {isAr ? 'الملف الشخصي والمؤسسة التعليمية' : 'Profile & Organization'}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder={isAr ? 'الاسم' : 'Display Name'}
                  className="rounded-xl border border-[#E6E8F0] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="text"
                  value={editOrg}
                  onChange={(e) => setEditOrg(e.target.value)}
                  placeholder={isAr ? 'المدرسة أو المؤسسة' : 'School / Organization'}
                  className="rounded-xl border border-[#E6E8F0] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  void runAction(async () => {
                    await onUpdateProfile({ displayName: editName, orgName: editOrg });
                    setStatusMsg(isAr ? 'تم تحديث البيانات.' : 'Profile updated.');
                  })
                }
                className="mt-3 rounded-xl border border-[#E6E8F0] px-4 py-2 text-xs font-semibold text-[#222B52] hover:border-[#6657E8] dark:border-slate-700 dark:text-white cursor-pointer"
              >
                {isAr ? 'حفظ التغييرات' : 'Save Profile'}
              </button>
            </section>
          )}

          {/* Offline Cache & Sync Controls */}
          <section className="rounded-2xl border border-[#E6E8F0] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#222B52] dark:text-white">
              <HardDriveDownload className="h-4 w-4 text-[#6657E8]" />
              {isAr ? 'المزامنة والعمل دون اتصال' : 'Offline Cache & Sync'}
            </h3>
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#69718B] dark:text-slate-300">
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
                  void runAction(async () => {
                    await onSyncPendingOffline();
                    setStatusMsg(
                      isAr ? 'تمت مزامنة النتائج المعلقة.' : 'Pending offline submissions synced.',
                    );
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E8F0] px-3.5 py-2 text-xs font-semibold text-[#222B52] disabled:opacity-40 dark:border-slate-700 dark:text-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#6657E8]" />
                {dict.syncNow}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
