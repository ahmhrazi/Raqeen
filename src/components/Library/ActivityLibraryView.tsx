import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CalendarPlus,
  Check,
  Code2,
  Copy,
  Download,
  Edit3,
  Folder,
  Heart,
  Link2,
  Play,
  Printer,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import {
  canCreateActivities,
  canDeleteActivity,
  canDuplicateActivity,
  canEditActivity,
  canManageClassrooms,
} from '../../../shared/permissions.ts';
import { getTemplateById, TEMPLATE_REGISTRY } from '../../../shared/templates.ts';
import type { Activity, Classroom, Collection, LanguageCode, UserProfile } from '../../../shared/types.ts';
import { TemplateIllustration } from '../Studio/TemplateIllustration.tsx';

interface ActivityLibraryViewProps {
  uiLang: LanguageCode;
  user: UserProfile | null;
  initialTab?: 'public' | 'mine' | 'favorites' | 'collections';
  activities: Activity[];
  classrooms: Classroom[];
  favoriteIds: string[];
  collections: Collection[];
  cachedOfflineIds: string[];
  onPlay: (activity: Activity) => void;
  onEdit: (activity: Activity) => void;
  onDuplicate: (activity: Activity) => void;
  onDelete: (activityId: string) => void;
  onPrint: (activity: Activity) => void;
  onToggleFavorite: (activityId: string) => void;
  onToggleOfflineCache: (activity: Activity) => void;
  onCreateCollection: (name: string) => void;
  onAddToCollection: (collectionId: string, activityId: string) => void;
  onQuickAssign: (input: {
    classroomId: string;
    activityId: string;
    title: string;
    dueDate?: string;
    maxAttempts: number;
  }) => Promise<void>;
}

export const ActivityLibraryView: React.FC<ActivityLibraryViewProps> = ({
  uiLang,
  user,
  initialTab = 'public',
  activities,
  classrooms,
  favoriteIds,
  collections,
  cachedOfflineIds,
  onPlay,
  onEdit,
  onDuplicate,
  onDelete,
  onPrint,
  onToggleFavorite,
  onToggleOfflineCache,
  onCreateCollection,
  onAddToCollection,
  onQuickAssign,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';
  const userId = user?.id ?? '';
  const canCreate = canCreateActivities(user);
  const canDuplicate = canDuplicateActivity(user);
  const canAssign = canManageClassrooms(user);

  const [tab, setTab] = useState<'public' | 'mine' | 'favorites' | 'collections'>(initialTab);
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [langFilter, setLangFilter] = useState<'all' | 'en' | 'ar'>('all');
  const [templateFilter, setTemplateFilter] = useState('all');
  const [newCollectionName, setNewCollectionName] = useState('');

  // Share / Embed / Assign modal state
  const [shareActivity, setShareActivity] = useState<Activity | null>(null);
  const [copiedState, setCopiedState] = useState<'url' | 'embed' | null>(null);
  const [assignClassId, setAssignClassId] = useState(classrooms[0]?.id ?? '');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDueDate, setAssignDueDate] = useState('');
  const [assignDoneMsg, setAssignDoneMsg] = useState<string | null>(null);

  useEffect(() => {
    setTab(!canCreate && (initialTab === 'mine' || initialTab === 'collections') ? 'public' : initialTab);
  }, [canCreate, initialTab]);

  const subjects = useMemo(
    () => Array.from(new Set(activities.map((a) => a.subject))).sort(),
    [activities],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter((a) => {
      if (tab === 'public' && a.visibility !== 'public') return false;
      if (tab === 'mine' && a.ownerId !== userId) return false;
      if (tab === 'favorites' && !favoriteIds.includes(a.id)) return false;

      if (subjectFilter !== 'all' && a.subject !== subjectFilter) return false;
      if (langFilter !== 'all' && a.language !== langFilter) return false;
      if (templateFilter !== 'all' && a.templateId !== templateFilter) return false;
      if (q) {
        const hay = `${a.title} ${a.description} ${a.subject} ${a.ownerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activities, favoriteIds, langFilter, search, subjectFilter, tab, templateFilter, userId]);

  const openShareModal = (act: Activity) => {
    setShareActivity(act);
    setAssignTitle(act.title);
    setAssignClassId(classrooms[0]?.id ?? '');
    setAssignDoneMsg(null);
    setCopiedState(null);
  };

  const copyText = async (text: string, kind: 'url' | 'embed') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore headless clipboard restriction
    }
    setCopiedState(kind);
    window.setTimeout(() => setCopiedState(null), 2000);
  };

  const playUrl = shareActivity
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/?play=${shareActivity.id}&autostart=1`
    : '';
  const embedHtml = shareActivity
    ? `<iframe style="max-width:100%" src="${playUrl}" width="720" height="520" frameborder="0" allowfullscreen></iframe>`
    : '';

  const libraryTabs = (
    canCreate
      ? ([
          ['public', dict.tabPublic],
          ['mine', dict.tabMine],
          ['favorites', dict.tabFavorites],
          ['collections', dict.tabCollections],
        ] as const)
      : ([
          ['public', dict.tabPublic],
          ['favorites', dict.tabFavorites],
        ] as const)
  );

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {libraryTabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                tab === key
                  ? 'bg-[#6657E8] text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Search & Filters */}
        {tab !== 'collections' && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={dict.searchPlaceholder}
                aria-label={dict.searchPlaceholder}
                className="w-64 rounded-xl border border-slate-200 bg-white py-2 ps-9 pe-3 text-sm text-slate-900 focus:border-[#6657E8] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <select
              aria-label={dict.allSubjects}
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">{dict.allSubjects}</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>

            <select
              aria-label={dict.allLanguages}
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value as 'all' | 'en' | 'ar')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">{dict.allLanguages}</option>
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>

            <select
              aria-label={dict.allTemplates}
              value={templateFilter}
              onChange={(e) => setTemplateFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">{dict.allTemplates}</option>
              {TEMPLATE_REGISTRY.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {isAr ? tpl.nameAr : tpl.nameEn}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Collections / Folders Tab */}
      {tab === 'collections' ? (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCollectionName.trim()) return;
              onCreateCollection(newCollectionName.trim());
              setNewCollectionName('');
            }}
            className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <input
              type="text"
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              placeholder={isAr ? 'اسم المجلد الجديد...' : 'New folder title...'}
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#6657E8] px-4 py-2 text-sm font-bold text-white hover:bg-[#5748D6]"
            >
              {isAr ? 'إنشاء مجلد' : 'Create Folder'}
            </button>
          </form>

          <div className="grid gap-4 md:grid-cols-2">
            {collections.map((col) => {
              const colActivities = activities.filter((a) => col.activityIds.includes(a.id));
              return (
                <div
                  key={col.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                      <Folder className="h-5 w-5 text-[#6657E8]" />
                      {col.name}
                    </h3>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {colActivities.length} {isAr ? 'نشاط' : 'items'}
                    </span>
                  </div>
                  {col.description && (
                    <p className="mt-1 text-xs text-slate-500">{col.description}</p>
                  )}
                  <div className="mt-4 space-y-2">
                    {colActivities.map((act) => (
                      <div
                        key={act.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-sm dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="h-9 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                            <TemplateIllustration templateId={act.templateId} />
                          </div>
                          <span className="truncate font-semibold text-slate-800 dark:text-slate-100">{act.title}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onPlay(act)}
                          className="shrink-0 text-xs font-bold text-[#6657E8] hover:underline"
                        >
                          {dict.playNow}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-500">{dict.noData}</p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((act) => {
            const tpl = getTemplateById(act.templateId);
            const isFav = favoriteIds.includes(act.id);
            const isCached = cachedOfflineIds.includes(act.id);
            const allowEdit = canEditActivity(user, act);
            const allowDelete = canDeleteActivity(user, act) && !act.isDemoSeed;

            return (
              <article
                key={act.id}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-[#6657E8]/70 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  {/* Wordwall 16:9 Template Thumbnail Banner */}
                  <button
                    type="button"
                    onClick={() => onPlay(act)}
                    className="relative block aspect-[16/9] w-full overflow-hidden border-b border-slate-100 text-start focus:outline-none dark:border-slate-800"
                  >
                    <TemplateIllustration
                      templateId={act.templateId}
                      className="h-full w-full transition duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-slate-950/75 via-slate-950/35 to-transparent px-4 pb-2.5 pt-6 text-white">
                      <span className="text-xs font-bold">{isAr ? tpl.nameAr : tpl.nameEn}</span>
                      <span className="font-mono text-[11px] opacity-90 tabular-nums">
                        {act.playsCount ?? 0} {isAr ? 'تشغيل' : 'plays'}
                      </span>
                    </div>
                  </button>

                  <div className="p-5 pb-3">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {act.subject} · {act.gradeLevel}
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">{act.title}</h3>
                    {act.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {act.description}
                      </p>
                    )}

                    <div className="mt-2.5 text-xs text-slate-500">
                      {act.ownerName}
                      {act.isDemoSeed ? ` · ${dict.demoMode}` : ''}
                      {act.attribution && (
                        <span>
                          {' '}
                          ·{' '}
                          {isAr
                            ? `مقتبس من ${act.attribution.originalOwnerName}`
                            : `Adapted from ${act.attribution.originalOwnerName}`}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPlay(act)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#6657E8] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#5748D6]"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {dict.playNow}
                    </button>
                    {allowEdit && (
                      <button
                        type="button"
                        onClick={() => onEdit(act)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        {dict.editInStudio}
                      </button>
                    )}
                    {canDuplicate && (
                      <button
                        type="button"
                        onClick={() => onDuplicate(act)}
                        title={dict.duplicate}
                        aria-label={`${dict.duplicate}: ${act.title}`}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openShareModal(act)}
                      title={dict.shareEmbed}
                      aria-label={`${dict.shareEmbed}: ${act.title}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrint(act)}
                      aria-label={`${dict.printWorksheet}: ${act.title}`}
                      title={dict.printWorksheet}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleOfflineCache(act)}
                      aria-label={`${isCached ? dict.cached : dict.cacheOffline}: ${act.title}`}
                      title={isCached ? dict.cached : dict.cacheOffline}
                      className={`rounded-lg border p-1.5 transition ${
                        isCached
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {isCached ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(act.id)}
                      aria-label={`${dict.tabFavorites}: ${act.title}`}
                      className={`rounded-lg border p-1.5 transition ${
                        isFav
                          ? 'border-rose-500 bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                    {canCreate && collections[0] && (
                      <button
                        type="button"
                        onClick={() => onAddToCollection(collections[0].id, act.id)}
                        aria-label={`${isAr ? 'إضافة إلى المجلد' : 'Add to folder'}: ${act.title}`}
                        title={isAr ? 'إضافة للمجلد' : 'Add to folder'}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {allowDelete && (
                      <button
                        type="button"
                        onClick={() => onDelete(act.id)}
                        aria-label={`${isAr ? 'حذف النشاط' : 'Delete'}: ${act.title}`}
                        className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-slate-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Wordwall Share / Embed / Quick Assignment Modal */}
      {shareActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{dict.shareEmbed}</h3>
                <p className="text-xs text-slate-500">{shareActivity.title}</p>
              </div>
              <button
                type="button"
                aria-label={isAr ? 'إغلاق' : 'Close'}
                onClick={() => setShareActivity(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Direct Link */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <Link2 className="h-3.5 w-3.5 text-[#6657E8]" />
                {isAr ? 'رابط التشغيل المباشر' : 'Direct Play Link'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  dir="ltr"
                  value={playUrl}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => copyText(playUrl, 'url')}
                  className="rounded-xl bg-[#6657E8] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#5748D6]"
                >
                  {copiedState === 'url' ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
                </button>
              </div>
            </div>

            {/* Iframe Embed */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <Code2 className="h-3.5 w-3.5 text-[#6657E8]" />
                {isAr ? 'كود التضمين (HTML Embed)' : 'Embed Code (iframe)'}
              </label>
              <div className="flex gap-2">
                <textarea
                  readOnly
                  dir="ltr"
                  rows={2}
                  value={embedHtml}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => copyText(embedHtml, 'embed')}
                  className="self-start rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#6657E8] dark:border-slate-700 dark:text-slate-200"
                >
                  {copiedState === 'embed' ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
                </button>
              </div>
            </div>

            {/* Quick Assign to Classroom */}
            {canAssign && classrooms.length > 0 && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!assignClassId) return;
                  await onQuickAssign({
                    classroomId: assignClassId,
                    activityId: shareActivity.id,
                    title: assignTitle.trim() || shareActivity.title,
                    dueDate: assignDueDate || undefined,
                    maxAttempts: 3,
                  });
                  setAssignDoneMsg(
                    isAr ? 'تم تعيين النشاط كواجب للفصل بنجاح!' : 'Assignment created for classroom!',
                  );
                }}
                className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-white">
                  <CalendarPlus className="h-4 w-4 text-[#6657E8]" />
                  {dict.assignToClass}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <select
                    value={assignClassId}
                    onChange={(e) => setAssignClassId(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={assignDueDate}
                    onChange={(e) => setAssignDueDate(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={assignTitle}
                    onChange={(e) => setAssignTitle(e.target.value)}
                    placeholder={isAr ? 'عنوان الواجب...' : 'Assignment title...'}
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#6657E8] px-4 py-2 text-xs font-bold text-white hover:bg-[#5748D6]"
                  >
                    {dict.assignToClass}
                  </button>
                </div>
                {assignDoneMsg && (
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {assignDoneMsg}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
