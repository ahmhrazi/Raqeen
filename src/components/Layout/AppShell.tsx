import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  ChevronDown,
  Compass,
  CreditCard,
  FolderOpen,
  Globe,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import {
  canCreateActivities,
  canManageClassrooms,
  canManageUsers,
  canUseAiAssistant,
  isLearnerOnlyRole,
} from '../../../shared/permissions.ts';
import type { LanguageCode, NotificationItem, UserProfile } from '../../../shared/types.ts';
import { RaqenLogo } from '../Brand/RaqenLogo.tsx';
import { RaqenMascot } from '../Brand/RaqenMascot.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

export type NavTab =
  | 'dashboard'
  | 'student_home'
  | 'community'
  | 'my_activities'
  | 'studio'
  | 'analytics'
  | 'classrooms'
  | 'ai'
  | 'admin'
  | 'billing'
  | 'settings';

interface AppShellProps {
  uiLang: LanguageCode;
  darkMode: boolean;
  activeTab: NavTab;
  user: UserProfile;
  isOnline: boolean;
  notifications: NotificationItem[];
  onChangeTab: (tab: NavTab) => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onCreateNew: () => void;
  onMarkAllRead: () => void;
  onSignOut: () => Promise<void>;
  onGoHome?: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  uiLang,
  darkMode,
  activeTab,
  user,
  isOnline,
  notifications,
  onChangeTab,
  onToggleLang,
  onToggleTheme,
  onCreateNew,
  onMarkAllRead,
  onSignOut,
  onGoHome,
  children,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const menuRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const canCreate = canCreateActivities(user);
  const canClassrooms = canManageClassrooms(user);
  const canAi = canUseAiAssistant(user);
  const canAdmin = canManageUsers(user);
  const isLearner = isLearnerOnlyRole(user.role);
  const isSuspended = user.status === 'suspended';

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const primaryLinks = useMemo<Array<{ id: NavTab; label: string; icon: React.ReactNode }>>(() => {
    if (isLearner) {
      return [
        { id: 'student_home', label: dict.navStudentHome, icon: <Home className="h-4 w-4" /> },
        { id: 'community', label: dict.navCommunity, icon: <Compass className="h-4 w-4" /> },
        { id: 'analytics', label: dict.navAnalytics, icon: <BarChart3 className="h-4 w-4" /> },
      ];
    }
    const items: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
      { id: 'dashboard', label: dict.navDashboard, icon: <Home className="h-4 w-4" /> },
      { id: 'community', label: dict.navCommunity, icon: <Compass className="h-4 w-4" /> },
    ];
    if (canCreate) {
      items.push({ id: 'my_activities', label: dict.navMyActivities, icon: <FolderOpen className="h-4 w-4" /> });
    }
    items.push({ id: 'analytics', label: dict.navAnalytics, icon: <BarChart3 className="h-4 w-4" /> });
    if (canClassrooms) {
      items.push({ id: 'classrooms', label: isAr ? 'الفصول والطلاب' : 'Classrooms', icon: <GraduationCap className="h-4 w-4" /> });
    }
    return items;
  }, [canClassrooms, canCreate, dict.navAnalytics, dict.navCommunity, dict.navDashboard, dict.navMyActivities, dict.navStudentHome, isAr, isLearner]);

  const toolLinks = useMemo<Array<{ id: NavTab; label: string; icon: React.ReactNode; tag?: string }>>(() => {
    const items: Array<{ id: NavTab; label: string; icon: React.ReactNode; tag?: string }> = [];
    if (canAi) {
      items.push({
        id: 'ai',
        label: dict.navAI,
        icon: <Sparkles className="h-4 w-4 text-[#6657E8]" />,
        tag: isAr ? 'ذكي' : 'AI',
      });
    }
    if (canAdmin) {
      items.push({
        id: 'admin',
        label: dict.navAdmin,
        icon: <Shield className="h-4 w-4 text-[#23B99A]" />,
        tag: isAr ? 'إدارة' : 'Admin',
      });
    }
    if (!isLearner) {
      items.push({ id: 'billing', label: dict.navBilling, icon: <CreditCard className="h-4 w-4" /> });
    }
    items.push({ id: 'settings', label: dict.navSettings, icon: <Settings className="h-4 w-4" /> });
    return items;
  }, [canAdmin, canAi, dict.navAI, dict.navAdmin, dict.navBilling, dict.navSettings, isAr, isLearner]);

  const getPageTitle = (tab: NavTab) => {
    switch (tab) {
      case 'student_home':
        return dict.navStudentHome;
      case 'dashboard':
        return isAr ? 'لوحة المعلم التفاعلية' : 'Teacher Dashboard';
      case 'community':
        return dict.navCommunity;
      case 'my_activities':
        return dict.navMyActivities;
      case 'studio':
        return isAr ? 'استوديو صناعة الأنشطة' : 'Activity Studio';
      case 'analytics':
        return dict.navAnalytics;
      case 'classrooms':
        return isAr ? 'الفصول والطلاب' : 'Classrooms & Students';
      case 'ai':
        return dict.navAI;
      case 'admin':
        return dict.navAdmin;
      case 'billing':
        return dict.navBilling;
      case 'settings':
        return dict.navSettings;
      default:
        return dict.brand;
    }
  };

  const handleSelectNav = (id: NavTab) => {
    if (id === 'studio') {
      if (canCreate) onCreateNew();
    } else {
      onChangeTab(id);
    }
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
  };

  if (isSuspended) {
    return (
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="flex min-h-screen items-center justify-center bg-[#F4F5FA] p-6 text-[#222B52] dark:bg-slate-950 dark:text-white"
      >
        <div className="w-full max-w-md space-y-4 rounded-3xl border border-[#D95365]/30 bg-white p-8 text-center shadow-lg dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FF7185]/15 text-[#D95365]">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold">{isAr ? 'تم تعليق الحساب مؤقتاً' : 'Account Suspended'}</h1>
          <p className="text-sm text-[#69718B] dark:text-slate-300">
            {isAr
              ? 'تم إيقاف صلاحية الوصول لهذا الحساب من قِبل إدارة المنصة. يرجى التواصل مع مشرف المدرسة أو المنصة.'
              : 'This account has been suspended by an administrator. Please contact your platform administrator.'}
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            {onGoHome && (
              <button
                type="button"
                onClick={onGoHome}
                className="rounded-xl border border-[#E6E8F0] px-4 py-2 text-xs font-bold text-[#222B52] dark:border-slate-700 dark:text-white"
              >
                {isAr ? 'الصفحة الرئيسية' : 'Home'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D95365] px-4 py-2 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              {dict.signOut}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#F4F5FA] text-[#222B52] dark:bg-slate-950 dark:text-slate-100 flex flex-col lg:flex-row font-sans overflow-x-hidden"
    >
      {/* DESKTOP SIDEBAR (RTL: Right-side in Arabic) */}
      <aside
        aria-label={isAr ? 'القائمة الجانبية الرئيسية' : 'Main Sidebar Navigation'}
        className="hidden lg:flex flex-col w-64 shrink-0 h-screen sticky top-0 z-40 bg-white border-e border-[#E6E8F0] dark:bg-slate-900 dark:border-slate-800 shadow-[0_2px_12px_rgba(34,43,82,0.03)]"
      >
        <div className="h-18 px-5 flex items-center justify-between border-b border-[#E6E8F0] dark:border-slate-800">
          <button
            type="button"
            onClick={() => (onGoHome ? onGoHome() : handleSelectNav(isLearner ? 'student_home' : 'dashboard'))}
            aria-label={isAr ? 'العودة إلى الصفحة الرئيسية' : 'Go to Home Page'}
            className="flex items-center gap-2.5 focus:outline-hidden group text-start cursor-pointer"
          >
            <RaqenLogo size="md" variant="horizontal" uiLang={uiLang} />
          </button>
        </div>

        {/* Create Activity CTA — Educators/Creators/Admins only */}
        {canCreate && (
          <div className="p-4 border-b border-[#E6E8F0]/70 dark:border-slate-800/70">
            <button
              type="button"
              onClick={onCreateNew}
              aria-label={dict.createActivity}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#6657E8] text-white font-medium text-sm shadow-[0_4px_12px_rgba(102,87,232,0.25)] hover:bg-[#5748D6] active:scale-[0.98] transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>{dict.createActivity}</span>
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div>
            <div className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-[#69718B] uppercase">
              {isLearner ? (isAr ? 'التعلم واللعب' : 'Learning') : isAr ? 'مساحة العمل' : 'Workspace'}
            </div>
            <nav className="space-y-1">
              {primaryLinks.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-[#EEEAFE] text-[#6657E8] dark:bg-[#6657E8]/20 dark:text-[#a59bff] font-semibold shadow-xs'
                        : 'text-[#69718B] hover:text-[#222B52] hover:bg-slate-50 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={active ? 'text-[#6657E8] dark:text-[#a59bff]' : 'text-[#69718B]'}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </div>
                    {active && <span className="w-1.5 h-4 rounded-full bg-[#6657E8] dark:bg-[#a59bff]" />}
                  </button>
                );
              })}
            </nav>
          </div>

          <div>
            <div className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-[#69718B] uppercase">
              {isLearner ? (isAr ? 'الحساب' : 'Account') : isAr ? 'الأدوات والإدارة' : 'Tools & Governance'}
            </div>
            <nav className="space-y-1">
              {toolLinks.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-[#EEEAFE] text-[#6657E8] dark:bg-[#6657E8]/20 dark:text-[#a59bff] font-semibold'
                        : 'text-[#69718B] hover:text-[#222B52] hover:bg-slate-50 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span>{item.icon}</span>
                      <span>{item.label}</span>
                    </div>
                    {item.tag && (
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#EEEAFE] text-[#6657E8] dark:bg-[#6657E8]/30 dark:text-[#a59bff]">
                        {item.tag}
                      </span>
                    )}
                  </button>
                );
              })}
              {onGoHome && (
                <button
                  type="button"
                  onClick={onGoHome}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[#69718B] hover:text-[#222B52] hover:bg-slate-50 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/60 transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Globe className="h-4 w-4 text-[#23B99A]" />
                    <span>{isAr ? 'الصفحة الرئيسية' : 'Home Page'}</span>
                  </div>
                </button>
              )}
            </nav>
          </div>

          <div className="mx-1 p-3 rounded-2xl bg-gradient-to-br from-[#EEEAFE]/60 to-white border border-[#E6E8F0] dark:from-slate-800/60 dark:to-slate-800/20 dark:border-slate-700/60 flex items-center gap-3">
            <RaqenMascot pose="learning" size="xs" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#222B52] dark:text-white">
                {isAr ? 'رفيقك الذكي راقين' : 'RAQEN Companion'}
              </div>
              <div className="text-[11px] text-[#69718B] dark:text-slate-400 truncate">
                {isAr ? 'ارتقِ بالتعلّم وأطلق الإبداع' : 'Rise, Learn & Create'}
              </div>
            </div>
          </div>
        </div>

        {/* User Footer */}
        <div className="p-3 border-t border-[#E6E8F0] dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={user.avatarUrl || '/src/assets/images/avatar_educator_demo_1797273140905.jpg'}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-lg object-cover ring-1 ring-[#6657E8]/20"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#222B52] dark:text-white truncate">
                  {user.displayName}
                </div>
                <div className="text-[10px] text-[#69718B] dark:text-slate-400 truncate">
                  {dict.roles[user.role]}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={darkMode ? dict.themeLight : dict.themeDark}
                className="p-1.5 rounded-lg text-[#69718B] hover:text-[#222B52] hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
              >
                {darkMode ? <Sun className="h-4 w-4 text-[#FFB84D]" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={onToggleLang}
                aria-label={dict.languageLabel}
                className="px-2 py-1 rounded-lg text-[11px] font-bold text-[#6657E8] bg-[#EEEAFE] dark:bg-[#6657E8]/20 dark:text-[#a59bff] transition cursor-pointer"
              >
                {isAr ? 'EN' : 'عربي'}
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT & TOP BAR */}
      <div className="flex-1 min-w-0 flex flex-col overflow-x-hidden">
        <header className="no-print sticky top-0 z-30 h-16 border-b border-[#E6E8F0] bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 transition-colors">
          <div className="h-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                aria-label={isAr ? 'فتح قائمة التنقل' : 'Open navigation menu'}
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-[#E6E8F0] text-[#222B52] dark:border-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition shrink-0"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="lg:hidden flex items-center gap-1.5 shrink-0">
                <RaqenLogo size="sm" variant="icon_only" uiLang={uiLang} />
              </div>

              <div className="min-w-0">
                <h1 className="text-xs sm:text-base font-bold text-[#222B52] dark:text-white truncate">
                  {getPageTitle(activeTab)}
                </h1>
                <p className="hidden md:block text-[11px] text-[#69718B] dark:text-slate-400 truncate">
                  {isAr
                    ? 'منصة راقين للتعلّم وصناعة الأنشطة التفاعلية'
                    : 'RAQEN Interactive Learning & Creation Platform'}
                </p>
              </div>
            </div>

            <div className="hidden md:flex items-center flex-1 max-w-md mx-4">
              <div className="relative w-full">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#69718B]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isAr ? 'ابحث في القوالب والأنشطة...' : 'Search activities & templates...'}
                  className="w-full h-9 ps-9 pe-4 rounded-xl border border-[#E6E8F0] bg-[#F4F5FA] text-xs text-[#222B52] placeholder-[#69718B] focus:outline-hidden focus:border-[#6657E8] focus:bg-white transition-all dark:bg-slate-800/80 dark:border-slate-700 dark:text-white"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <PWAInstallButton uiLang={uiLang} />

              {canCreate && (
                <button
                  type="button"
                  onClick={onCreateNew}
                  aria-label={dict.createActivity}
                  className="lg:hidden flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#6657E8] text-white text-xs font-semibold shadow-xs hover:bg-[#5748D6] shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{dict.createActivity}</span>
                </button>
              )}

              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  aria-label={dict.notificationsTitle}
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative p-2 rounded-xl border border-[#E6E8F0] bg-white text-[#69718B] hover:text-[#6657E8] hover:border-[#6657E8]/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 transition cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -end-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#6657E8] px-1 font-mono text-[10px] font-bold text-white shadow-xs">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute end-0 top-12 z-50 w-80 rounded-2xl border border-[#E6E8F0] bg-white p-4 shadow-[0_12px_32px_rgba(34,43,82,0.12)] dark:border-slate-700 dark:bg-slate-900">
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <h2 className="text-xs font-bold text-[#222B52] dark:text-white">
                          {dict.notificationsTitle}
                        </h2>
                        {unreadCount > 0 && (
                          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-[#EEEAFE] text-[#6657E8]">
                            {unreadCount} {isAr ? 'جديدة' : 'new'}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        className="text-[11px] font-semibold text-[#6657E8] hover:underline cursor-pointer"
                      >
                        {dict.markAllRead}
                      </button>
                    </div>

                    <div className="max-h-64 space-y-2 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="py-6 text-center text-xs text-[#69718B]">
                          <RaqenMascot pose="thinking" size="xs" className="mx-auto mb-2 opacity-50" />
                          <p>{dict.noData}</p>
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`rounded-xl border p-2.5 text-xs transition ${
                              n.read
                                ? 'border-[#E6E8F0]/70 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/40 text-[#69718B]'
                                : 'border-[#6657E8]/20 bg-[#EEEAFE]/50 dark:border-[#6657E8]/40 dark:bg-[#6657E8]/10 text-[#222B52] dark:text-slate-200'
                            }`}
                          >
                            <div className="font-semibold">{n.title}</div>
                            <div className="mt-0.5 text-[11px] opacity-80">{n.body}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onToggleLang}
                aria-label={dict.languageLabel}
                className="hidden sm:flex items-center px-2.5 py-1.5 rounded-xl border border-[#E6E8F0] bg-white text-xs font-semibold text-[#222B52] hover:border-[#6657E8]/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 transition cursor-pointer"
              >
                {isAr ? 'EN' : 'عربي'}
              </button>

              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  aria-label={isAr ? 'خيارات الحساب' : 'User profile options'}
                  className="flex items-center gap-2 p-1.5 rounded-xl border border-[#E6E8F0] bg-white hover:border-[#6657E8]/40 dark:border-slate-700 dark:bg-slate-800 transition cursor-pointer"
                >
                  <img
                    src={user.avatarUrl || '/src/assets/images/avatar_educator_demo_1797273140905.jpg'}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-lg object-cover"
                  />
                  <ChevronDown className="h-3.5 w-3.5 text-[#69718B]" />
                </button>

                {userMenuOpen && (
                  <div className="absolute end-0 top-12 z-50 w-64 rounded-2xl border border-[#E6E8F0] bg-white p-2 shadow-[0_12px_32px_rgba(34,43,82,0.12)] dark:border-slate-700 dark:bg-slate-900">
                    <div className="border-b border-[#E6E8F0] px-3 py-2.5 dark:border-slate-800">
                      <div className="truncate text-xs font-bold text-[#222B52] dark:text-white">
                        {user.displayName}
                      </div>
                      <div className="truncate text-[11px] text-[#69718B] dark:text-slate-400">
                        {dict.roles[user.role]} · {user.email}
                      </div>
                    </div>

                    <div className="py-1 space-y-0.5">
                      {onGoHome && (
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            onGoHome();
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#222B52] hover:bg-[#EEEAFE] hover:text-[#6657E8] dark:text-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
                        >
                          <Globe className="h-4 w-4 text-[#23B99A]" />
                          <span>{isAr ? 'الصفحة الرئيسية' : 'Home Page'}</span>
                        </button>
                      )}
                      {toolLinks.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectNav(item.id)}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#222B52] hover:bg-[#EEEAFE] hover:text-[#6657E8] dark:text-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
                        >
                          {item.icon}
                          <span>{item.label}</span>
                        </button>
                      ))}
                    </div>

                    <div className="border-t border-[#E6E8F0] pt-1 dark:border-slate-800 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          onToggleTheme();
                          setUserMenuOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[#222B52] hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          {darkMode ? (
                            <Sun className="h-4 w-4 text-[#FFB84D]" />
                          ) : (
                            <Moon className="h-4 w-4 text-[#69718B]" />
                          )}
                          <span>{darkMode ? dict.themeLight : dict.themeDark}</span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onToggleLang();
                          setUserMenuOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[#222B52] hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
                      >
                        <span>{dict.languageLabel}</span>
                        <span className="font-bold text-[#6657E8]">{isAr ? 'English' : 'العربية'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          void onSignOut();
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-[#D95365] hover:bg-[#FF7185]/10 transition cursor-pointer"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>{dict.signOut}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {!isOnline && (
          <div className="no-print flex items-center justify-center gap-2 border-b border-[#FFB84D] bg-[#FFF9E6] px-4 py-2 text-xs font-medium text-[#222B52] dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
            <WifiOff className="h-4 w-4 text-[#D99120] shrink-0" />
            <span>{dict.offlineBanner}</span>
          </div>
        )}

        <main className="min-w-0 flex-1 w-full max-w-[1440px] mx-auto p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      {/* RESPONSIVE MOBILE DRAWER */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#222B52]/40 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[80vw] flex-col bg-white p-4 dark:bg-slate-900 border-e border-[#E6E8F0] dark:border-slate-800 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E6E8F0] pb-3 dark:border-slate-800">
              <RaqenLogo size="sm" variant="horizontal" uiLang={uiLang} />
              <button
                type="button"
                aria-label={isAr ? 'إغلاق قائمة التنقل' : 'Close navigation menu'}
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-[#69718B] hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onCreateNew();
                }}
                className="mb-4 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#6657E8] text-white font-medium text-sm shadow-xs hover:bg-[#5748D6]"
              >
                <Plus className="h-4 w-4" />
                <span>{dict.createActivity}</span>
              </button>
            )}

            <nav className="flex-1 space-y-1 overflow-y-auto">
              {[...primaryLinks, ...toolLinks].map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                      active
                        ? 'bg-[#EEEAFE] text-[#6657E8] font-semibold dark:bg-[#6657E8]/20 dark:text-[#a59bff]'
                        : 'text-[#69718B] hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
              {onGoHome && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onGoHome();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#69718B] hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition"
                >
                  <Globe className="h-4 w-4 text-[#23B99A]" />
                  <span>{isAr ? 'الصفحة الرئيسية' : 'Home Page'}</span>
                </button>
              )}
            </nav>

            <div className="mt-4 border-t border-[#E6E8F0] pt-3 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={user.avatarUrl || '/src/assets/images/avatar_educator_demo_1797273140905.jpg'}
                  alt={user.displayName}
                  className="h-7 w-7 rounded-lg object-cover"
                />
                <span className="text-xs font-bold text-[#222B52] dark:text-white truncate max-w-[110px]">
                  {user.displayName}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void onSignOut();
                  }}
                  aria-label={dict.signOut}
                  className="p-1.5 rounded-lg text-[#D95365] hover:bg-[#FF7185]/10"
                >
                  <LogOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onToggleLang}
                  className="px-2 py-1 rounded-lg text-xs font-bold text-[#6657E8] bg-[#EEEAFE]"
                >
                  {isAr ? 'EN' : 'عربي'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
