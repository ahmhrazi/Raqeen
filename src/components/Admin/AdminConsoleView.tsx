import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity as ActivityIcon,
  Edit3,
  Eye,
  History,
  RefreshCw,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import { ALL_USER_ROLES, isPlatformAdminUser } from '../../../shared/permissions.ts';
import type {
  AccountStatus,
  Activity,
  LanguageCode,
  UserProfile,
  UserRole,
} from '../../../shared/types.ts';

interface AdminAuditLog {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string;
}

interface AdminConsoleViewProps {
  uiLang: LanguageCode;
  currentUser: UserProfile;
  getAuthHeaders: () => Promise<Record<string, string>>;
  onEditInStudio: (activity: Activity) => void;
  onPlayActivity: (activity: Activity) => void;
  onActivitiesMutated: () => Promise<void>;
}

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({
  uiLang,
  currentUser,
  getAuthHeaders,
  onEditInStudio,
  onPlayActivity,
  onActivitiesMutated,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';
  const isPlatform = isPlatformAdminUser(currentUser);

  const [tab, setTab] = useState<'users' | 'content' | 'audit'>('users');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [assignableRoles, setAssignableRoles] = useState<UserRole[]>(ALL_USER_ROLES);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/v1/admin/overview', {
        headers,
        credentials: 'same-origin',
      });
      const json = (await res.json()) as {
        users?: UserProfile[];
        activities?: Activity[];
        auditLogs?: AdminAuditLog[];
        assignableRoles?: UserRole[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || dict.errorGeneric);
      }
      setUsers(json.users ?? []);
      setActivities(json.activities ?? []);
      setAuditLogs(json.auditLogs ?? []);
      if (json.assignableRoles && json.assignableRoles.length > 0) {
        setAssignableRoles(json.assignableRoles);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : dict.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [dict.errorGeneric, getAuthHeaders]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleUpdateUser = async (
    targetUserId: string,
    patch: { role?: UserRole; status?: AccountStatus },
  ) => {
    setBusyId(targetUserId);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/v1/admin/users/${targetUserId}`, {
        method: 'PATCH',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
          'X-Requested-With': 'QalamPlay',
        },
        credentials: 'same-origin',
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as { user?: UserProfile; error?: string };
      if (!res.ok || !json.user) {
        throw new Error(json.error || dict.errorGeneric);
      }
      setUsers((prev) => prev.map((u) => (u.id === targetUserId ? json.user! : u)));
      setStatusMsg(isAr ? 'تم تحديث صلاحيات وحالة الحساب.' : 'Account role/status updated.');
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : dict.errorGeneric);
    } finally {
      setBusyId(null);
    }
  };

  const handleModerateActivity = async (
    activityId: string,
    patch: { visibility?: Activity['visibility']; status?: Activity['status'] },
  ) => {
    setBusyId(activityId);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/v1/admin/activities/${activityId}/moderate`, {
        method: 'PATCH',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
          'X-Requested-With': 'QalamPlay',
        },
        credentials: 'same-origin',
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as { activity?: Activity; error?: string };
      if (!res.ok || !json.activity) {
        throw new Error(json.error || dict.errorGeneric);
      }
      setActivities((prev) => prev.map((a) => (a.id === activityId ? json.activity! : a)));
      setStatusMsg(isAr ? 'تم تحديث حالة النشاط في المنصة.' : 'Activity visibility/status updated.');
      await onActivitiesMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : dict.errorGeneric);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteActivity = async (activityId: string) => {
    setBusyId(activityId);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/v1/admin/activities/${activityId}`, {
        method: 'DELETE',
        headers: {
          ...headers,
          'X-Requested-With': 'QalamPlay',
        },
        credentials: 'same-origin',
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(json.error || dict.errorGeneric);
      }
      setActivities((prev) => prev.filter((a) => a.id !== activityId));
      setStatusMsg(isAr ? 'تم حذف النشاط نهائياً.' : 'Activity permanently deleted.');
      await onActivitiesMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : dict.errorGeneric);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6E8F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEEAFE] text-[#6657E8]">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-[#222B52] dark:text-white">
              {dict.navAdmin}
            </h2>
            <p className="text-xs text-[#69718B] dark:text-slate-400">
              {isPlatform
                ? isAr
                  ? 'صلاحية المشرف العام: إدارة جميع الحسابات والأدوار ومراجعة كافة الأنشطة وسجل العمليات.'
                  : 'Platform Admin: manage all accounts, assign roles, moderate content, and inspect audit logs.'
                : isAr
                  ? 'صلاحية مدير المؤسسة/المدرسة: إدارة حسابات ومحتوى مؤسستك.'
                  : 'Organization Admin: manage accounts and activities within your organization.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E8F0] px-3.5 py-2 text-xs font-bold text-[#222B52] hover:border-[#6657E8] dark:border-slate-700 dark:text-white cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{isAr ? 'تحديث البيانات' : 'Refresh'}</span>
        </button>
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

      {/* KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E6E8F0] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#69718B]">
            <Users className="h-4 w-4 text-[#6657E8]" />
            <span>{isAr ? 'الحسابات المسجلة' : 'Managed Accounts'}</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-[#222B52] tabular-nums dark:text-white">
            {users.length}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6E8F0] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#69718B]">
            <ActivityIcon className="h-4 w-4 text-[#23B99A]" />
            <span>{isAr ? 'الأنشطة الخاضعة للإشراف' : 'Activities Under Governance'}</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-[#222B52] tabular-nums dark:text-white">
            {activities.length}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6E8F0] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#69718B]">
            <UserCheck className="h-4 w-4 text-[#FFB84D]" />
            <span>{isAr ? 'الأدوار السبعة المفعلة' : 'Active Roles'}</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-[#222B52] tabular-nums dark:text-white">
            {ALL_USER_ROLES.length}
          </div>
        </div>
      </div>

      {/* Console Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#E6E8F0] bg-white p-1.5 w-fit dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`rounded-lg px-4 py-2 text-xs font-bold transition cursor-pointer ${
            tab === 'users'
              ? 'bg-[#6657E8] text-white'
              : 'text-[#69718B] hover:text-[#222B52] dark:text-slate-300'
          }`}
        >
          {isAr ? `الحسابات والأدوار (${users.length})` : `Users & Roles (${users.length})`}
        </button>
        <button
          type="button"
          onClick={() => setTab('content')}
          className={`rounded-lg px-4 py-2 text-xs font-bold transition cursor-pointer ${
            tab === 'content'
              ? 'bg-[#6657E8] text-white'
              : 'text-[#69718B] hover:text-[#222B52] dark:text-slate-300'
          }`}
        >
          {isAr ? `مراقبة المحتوى (${activities.length})` : `Content Moderation (${activities.length})`}
        </button>
        {isPlatform && (
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition cursor-pointer ${
              tab === 'audit'
                ? 'bg-[#6657E8] text-white'
                : 'text-[#69718B] hover:text-[#222B52] dark:text-slate-300'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>{isAr ? 'سجل التدقيق' : 'Audit Logs'}</span>
          </button>
        )}
      </div>

      {/* Users Table */}
      {tab === 'users' && (
        <div className="overflow-x-auto rounded-2xl border border-[#E6E8F0] bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-[#E6E8F0] bg-[#F4F5FA] text-[#69718B] dark:border-slate-800 dark:bg-slate-800/70">
              <tr>
                <th className="px-4 py-3 text-start font-bold">{isAr ? 'المستخدم' : 'User'}</th>
                <th className="px-4 py-3 text-start font-bold">{isAr ? 'المؤسسة' : 'Organization'}</th>
                <th className="px-4 py-3 text-start font-bold">{dict.roleLabel}</th>
                <th className="px-4 py-3 text-start font-bold">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="px-4 py-3 text-start font-bold">{isAr ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E8F0] dark:divide-slate-800">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#69718B]">
                    {loading ? dict.loading : dict.noData}
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  const suspended = u.status === 'suspended';
                  return (
                    <tr key={u.id} className="hover:bg-[#F4F5FA]/50 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#222B52] dark:text-white">
                          {u.displayName}{' '}
                          {u.isPlatformAdmin && (
                            <span className="ms-1 rounded bg-[#EEEAFE] px-1.5 py-0.5 text-[10px] font-bold text-[#6657E8]">
                              {isAr ? 'مشرف المنصة' : 'Platform Admin'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#69718B]">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 text-[#69718B]">{u.orgName || '—'}</td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`${dict.roleLabel}: ${u.displayName}`}
                          disabled={busyId === u.id || u.isPlatformAdmin}
                          value={u.role}
                          onChange={(e) =>
                            void handleUpdateUser(u.id, { role: e.target.value as UserRole })
                          }
                          className="rounded-lg border border-[#E6E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#222B52] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        >
                          {ALL_USER_ROLES.filter(
                            (r) => assignableRoles.includes(r) || r === u.role,
                          ).map((r) => (
                            <option key={r} value={r}>
                              {dict.roles[r]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            suspended
                              ? 'bg-[#FF7185]/15 text-[#D95365]'
                              : 'bg-[#23B99A]/15 text-[#209B76]'
                          }`}
                        >
                          {suspended
                            ? isAr
                              ? 'موقوف'
                              : 'Suspended'
                            : isAr
                              ? 'نشط'
                              : 'Active'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {!isSelf && !u.isPlatformAdmin && (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() =>
                              void handleUpdateUser(u.id, {
                                status: suspended ? 'active' : 'suspended',
                              })
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                              suspended
                                ? 'border-[#23B99A] text-[#209B76] hover:bg-[#23B99A]/10'
                                : 'border-[#D95365]/40 text-[#D95365] hover:bg-[#FF7185]/10'
                            }`}
                          >
                            <ShieldAlert className="h-3.5 w-3.5" />
                            <span>
                              {suspended
                                ? isAr
                                  ? 'إعادة التفعيل'
                                  : 'Activate'
                                : isAr
                                  ? 'تعليق الحساب'
                                  : 'Suspend'}
                            </span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Content Moderation Table */}
      {tab === 'content' && (
        <div className="overflow-x-auto rounded-2xl border border-[#E6E8F0] bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-[#E6E8F0] bg-[#F4F5FA] text-[#69718B] dark:border-slate-800 dark:bg-slate-800/70">
              <tr>
                <th className="px-4 py-3 text-start font-bold">{isAr ? 'النشاط' : 'Activity'}</th>
                <th className="px-4 py-3 text-start font-bold">{isAr ? 'المؤلف' : 'Owner'}</th>
                <th className="px-4 py-3 text-start font-bold">{isAr ? 'الظهور' : 'Visibility'}</th>
                <th className="px-4 py-3 text-start font-bold">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="px-4 py-3 text-start font-bold">{isAr ? 'أدوات الإدارة' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E8F0] dark:divide-slate-800">
              {activities.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#69718B]">
                    {loading ? dict.loading : dict.noData}
                  </td>
                </tr>
              ) : (
                activities.map((act) => (
                  <tr key={act.id} className="hover:bg-[#F4F5FA]/50 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#222B52] dark:text-white">{act.title}</div>
                      <div className="text-[11px] text-[#69718B]">
                        {act.subject} · {act.gradeLevel}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#69718B]">{act.ownerName}</td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`${isAr ? 'الظهور' : 'Visibility'}: ${act.title}`}
                        disabled={busyId === act.id}
                        value={act.visibility}
                        onChange={(e) =>
                          void handleModerateActivity(act.id, {
                            visibility: e.target.value as Activity['visibility'],
                          })
                        }
                        className="rounded-lg border border-[#E6E8F0] bg-white px-2 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        <option value="public">{isAr ? 'عام (المجتمع)' : 'Public'}</option>
                        <option value="unlisted">{isAr ? 'بالرابط فقط' : 'Unlisted'}</option>
                        <option value="private">{isAr ? 'خاص' : 'Private'}</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`${isAr ? 'الحالة' : 'Status'}: ${act.title}`}
                        disabled={busyId === act.id}
                        value={act.status}
                        onChange={(e) =>
                          void handleModerateActivity(act.id, {
                            status: e.target.value as Activity['status'],
                          })
                        }
                        className="rounded-lg border border-[#E6E8F0] bg-white px-2 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        <option value="published">{isAr ? 'منشور' : 'Published'}</option>
                        <option value="draft">{isAr ? 'مسودة' : 'Draft'}</option>
                        <option value="archived">{isAr ? 'مؤرشف' : 'Archived'}</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPlayActivity(act)}
                          title={dict.playNow}
                          className="rounded-lg border border-[#E6E8F0] p-1.5 text-[#6657E8] hover:bg-[#EEEAFE] dark:border-slate-700 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditInStudio(act)}
                          title={dict.editInStudio}
                          className="rounded-lg border border-[#E6E8F0] p-1.5 text-[#222B52] hover:border-[#6657E8] dark:border-slate-700 dark:text-white cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === act.id}
                          onClick={() => void handleDeleteActivity(act.id)}
                          title={isAr ? 'حذف النشاط' : 'Delete activity'}
                          className="rounded-lg border border-[#E6E8F0] p-1.5 text-[#D95365] hover:bg-[#FF7185]/10 dark:border-slate-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Audit Logs */}
      {tab === 'audit' && isPlatform && (
        <div className="rounded-2xl border border-[#E6E8F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          {auditLogs.length === 0 ? (
            <p className="text-xs text-[#69718B]">{dict.noData}</p>
          ) : (
            <div className="space-y-2">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6E8F0] bg-[#F4F5FA]/60 px-3.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#6657E8]">{log.action}</span>
                    <span className="text-[#69718B]">·</span>
                    <span className="text-[#222B52] dark:text-slate-200">
                      {log.targetType}: <span className="font-mono">{log.targetId}</span>
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#69718B]">{log.createdAt}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
