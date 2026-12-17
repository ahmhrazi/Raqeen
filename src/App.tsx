import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { ArrowLeft, ArrowRight, LayoutDashboard, LogIn, Moon, Sun } from 'lucide-react';
import { getDirection, t } from '../shared/i18n.ts';
import {
  PLATFORM_ADMIN_EMAIL,
  canCreateActivities,
  canDeleteActivity,
  canDuplicateActivity,
  canEditActivity,
  canManageClassrooms,
  canManageUsers,
  canUseAiAssistant,
  getDefaultWorkspaceTab,
  isLearnerOnlyRole,
} from '../shared/permissions.ts';
import { getTemplateById } from '../shared/templates.ts';
import { createEmptyContent, getCompatibleTemplates } from '../shared/transformer.ts';
import type {
  Activity,
  Assignment,
  Classroom,
  Collection,
  GameSubmission,
  LanguageCode,
  NotificationItem,
  TemplateId,
  UserProfile,
  UserRole,
} from '../shared/types.ts';
import { AdminConsoleView } from './components/Admin/AdminConsoleView.tsx';
import { AiAssistantView } from './components/AI/AiAssistantView.tsx';
import { AnalyticsView } from './components/Analytics/AnalyticsView.tsx';
import { AuthGateModal } from './components/Auth/AuthGateModal.tsx';
import { AuthSettingsView } from './components/Auth/AuthSettingsView.tsx';
import { BillingView } from './components/Billing/BillingView.tsx';
import { RaqenLogo } from './components/Brand/RaqenLogo.tsx';
import { ClassroomsView } from './components/Classrooms/ClassroomsView.tsx';
import { DashboardView } from './components/Dashboard/DashboardView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { GamePlayerShell } from './components/Games/GamePlayerShell.tsx';
import { LandingView } from './components/Landing/LandingView.tsx';
import { AppShell, type NavTab } from './components/Layout/AppShell.tsx';
import { ActivityLibraryView } from './components/Library/ActivityLibraryView.tsx';
import { PrintableWorksheetView } from './components/Print/PrintableWorksheetView.tsx';
import { StudentPortalView } from './components/Student/StudentPortalView.tsx';
import { ActivityStudioView } from './components/Studio/ActivityStudioView.tsx';
import {
  DEFAULT_SETTINGS,
  DEMO_ACTIVITIES,
  DEMO_ASSIGNMENTS,
  DEMO_CLASSROOMS,
  DEMO_COLLECTIONS,
  DEMO_NOTIFICATIONS,
  DEMO_SUBMISSIONS,
} from './data/seedData.ts';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutFirebase,
  testFirestoreConnection,
} from './lib/firebase.ts';
import {
  cacheActivityOffline,
  getCachedActivities,
  getPendingSubmissions,
  queueOfflineSubmission,
  removeCachedActivity,
  removePendingSubmission,
} from './lib/offlineDb.ts';
import { useOnlineStatus } from './lib/usePWA.ts';

type PendingAuthIntent =
  | { kind: 'workspace'; tab?: NavTab }
  | { kind: 'create'; templateId?: TemplateId }
  | null;

function tsToIso(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

function makeFreshActivity(
  user: UserProfile | null,
  lang: LanguageCode,
  templateId: TemplateId = 'quiz',
): Activity {
  const tpl = getTemplateById(templateId);
  const content = createEmptyContent(tpl.primaryFamily);
  const stamp = Date.now();
  const isAr = lang === 'ar';

  if (tpl.primaryFamily === 'mcq') {
    content.questions = [
      {
        id: `q_${stamp}`,
        prompt: isAr ? 'اكتب سؤالك الأول هنا' : 'Enter your first question here',
        options: isAr
          ? ['الخيار الصحيح', 'الخيار الثاني', 'الخيار الثالث', 'الخيار الرابع']
          : ['Correct Option', 'Distractor B', 'Distractor C', 'Distractor D'],
        correctIndex: 0,
      },
    ];
  } else if (tpl.primaryFamily === 'pairs') {
    content.pairs = [
      {
        id: `p_${stamp}_1`,
        term: isAr ? 'المصطلح الأول' : 'Key Term 1',
        match: isAr ? 'التعريف المطابق' : 'Matching Definition 1',
      },
      {
        id: `p_${stamp}_2`,
        term: isAr ? 'المصطلح الثاني' : 'Key Term 2',
        match: isAr ? 'التعريف المطابق الثاني' : 'Matching Definition 2',
      },
    ];
  } else if (tpl.primaryFamily === 'words') {
    content.wordItems = [
      {
        id: `w_${stamp}_1`,
        word: isAr ? 'العلوم' : 'DISCOVERY',
        clue: isAr ? 'البحث والمعرفة العلمية' : 'Finding something new',
      },
      {
        id: `w_${stamp}_2`,
        word: isAr ? 'طاقة' : 'ENERGY',
        clue: isAr ? 'القدرة على بذل شغل' : 'Capacity to do work',
      },
    ];
  } else if (tpl.primaryFamily === 'groups') {
    content.groups = [
      {
        id: `g_${stamp}_1`,
        name: isAr ? 'المجموعة الأولى' : 'Group 1',
        items: isAr ? ['عنصر ١', 'عنصر ٢'] : ['Item 1', 'Item 2'],
      },
      {
        id: `g_${stamp}_2`,
        name: isAr ? 'المجموعة الثانية' : 'Group 2',
        items: isAr ? ['عنصر ٣', 'عنصر ٤'] : ['Item 3', 'Item 4'],
      },
    ];
  } else if (tpl.primaryFamily === 'sequence') {
    content.sequence = [
      { id: `s_${stamp}_1`, dateOrStep: isAr ? 'الخطوة ١' : 'Step 1', label: isAr ? 'البداية' : 'Start' },
      { id: `s_${stamp}_2`, dateOrStep: isAr ? 'الخطوة ٢' : 'Step 2', label: isAr ? 'التنفيذ' : 'Middle' },
      { id: `s_${stamp}_3`, dateOrStep: isAr ? 'الخطوة ٣' : 'Step 3', label: isAr ? 'النتيجة' : 'Finish' },
    ];
  } else if (tpl.primaryFamily === 'cloze') {
    content.clozeItems = [
      {
        id: `c_${stamp}`,
        sentence: isAr ? 'تشرق ___ كل صباح من جهة الشرق.' : 'The ___ rises in the east.',
        answers: isAr ? ['الشمس'] : ['sun'],
        distractors: isAr ? ['القمر', 'النجوم'] : ['moon', 'clouds'],
      },
    ];
  } else if (tpl.primaryFamily === 'diagram') {
    content.diagramImageUrl = '/src/assets/images/template_science_diagram_1797273138217.jpg';
    content.diagramPoints = [
      { id: `d_${stamp}_1`, label: isAr ? 'النقطة الأولى' : 'Point 1', x: 35, y: 40, hint: '' },
      { id: `d_${stamp}_2`, label: isAr ? 'النقطة الثانية' : 'Point 2', x: 65, y: 60, hint: '' },
    ];
  } else if (tpl.primaryFamily === 'equations') {
    content.equations = [
      {
        id: `eq_${stamp}`,
        prompt: isAr ? 'كوّن معادلة ناتجها 12' : 'Build an expression equal to 12',
        targetResult: 12,
        availableTiles: ['(', '2', '+', '4', ')', '*', '2', '-', '1'],
        solutionExpression: '(2+4)*2',
      },
    ];
  } else if (tpl.primaryFamily === 'speaking') {
    content.speakingPrompts = [
      {
        id: `sp_${stamp}`,
        prompt: isAr ? 'اشرح الفكرة الرئيسية في درس اليوم بأسلوبك.' : 'Explain today’s key idea in your own words.',
        sampleResponse: isAr ? 'نموذج إجابة مقترح للمعلم' : 'Model answer guide',
      },
    ];
  }

  const now = new Date().toISOString();
  return {
    id: `act_${stamp}`,
    ownerId: user?.id ?? 'guest',
    ownerName: user?.displayName ?? (isAr ? 'معلم' : 'Educator'),
    orgId: user?.orgId,
    title: isAr ? 'نشاط تفاعلي جديد' : 'Untitled Interactive Activity',
    description: '',
    language: lang,
    subject: isAr ? 'العلوم' : 'General',
    gradeLevel: isAr ? 'الصف السادس' : 'Grade 6',
    templateId,
    contentSchemaVersion: 1,
    content,
    settings: { ...DEFAULT_SETTINGS },
    visibility: 'private',
    status: 'draft',
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
}

function resolvePermittedTab(user: UserProfile, requested?: NavTab): NavTab {
  if (user.status === 'suspended') {
    return getDefaultWorkspaceTab(user);
  }
  if (isLearnerOnlyRole(user.role)) {
    if (requested === 'community' || requested === 'analytics' || requested === 'settings' || requested === 'student_home') {
      return requested;
    }
    return 'student_home';
  }
  if (!requested) return getDefaultWorkspaceTab(user);
  if (requested === 'admin' && !canManageUsers(user)) return 'dashboard';
  if (requested === 'studio' && !canCreateActivities(user)) return getDefaultWorkspaceTab(user);
  if (requested === 'classrooms' && !canManageClassrooms(user)) return getDefaultWorkspaceTab(user);
  if (requested === 'ai' && !canUseAiAssistant(user)) return getDefaultWorkspaceTab(user);
  return requested;
}

function QalamPlayPlatform() {
  const isOnline = useOnlineStatus();

  const [uiLang, setUiLang] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem('qalamplay_lang_v2');
    return saved === 'en' ? 'en' : 'ar';
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => localStorage.getItem('qalamplay_theme') === 'dark');

  // Guests always start on the public landing page until authenticated
  const [showLanding, setShowLanding] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authResolved, setAuthResolved] = useState<boolean>(false);
  const [hasPlatformAdmin, setHasPlatformAdmin] = useState<boolean>(true);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  // Session token kept in React memory only (never in Web Storage); HttpOnly cookie persists across reloads
  const [localToken, setLocalToken] = useState<string | null>(null);

  // Auth Gate Modal state
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');
  const [pendingIntent, setPendingIntent] = useState<PendingAuthIntent>(null);

  const [activities, setActivities] = useState<Activity[]>(DEMO_ACTIVITIES);
  const [classrooms, setClassrooms] = useState<Classroom[]>(DEMO_CLASSROOMS);
  const [assignments, setAssignments] = useState<Assignment[]>(DEMO_ASSIGNMENTS);
  const [submissions, setSubmissions] = useState<GameSubmission[]>(() => {
    try {
      const saved = localStorage.getItem('qalamplay_local_submissions');
      if (saved) {
        const parsed = JSON.parse(saved) as GameSubmission[];
        return [...parsed, ...DEMO_SUBMISSIONS.filter((d) => !parsed.some((p) => p.id === d.id))];
      }
    } catch {
      // ignore
    }
    return DEMO_SUBMISSIONS;
  });
  const [collections, setCollections] = useState<Collection[]>(DEMO_COLLECTIONS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEMO_NOTIFICATIONS);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('qalamplay_favorites');
      return raw ? (JSON.parse(raw) as string[]) : ['demo_photosynthesis_quiz'];
    } catch {
      return [];
    }
  });

  // Offline IndexedDB caches
  const [cachedOfflineIds, setCachedOfflineIds] = useState<string[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);

  // Active sub-modes (Player, Studio draft, Print target)
  const [playingTarget, setPlayingTarget] = useState<{
    activity: Activity;
    assignment?: Assignment;
    autoStart?: boolean;
  } | null>(null);
  const [studioDraft, setStudioDraft] = useState<Activity>(() => makeFreshActivity(null, 'ar'));
  const [studioOpenPicker, setStudioOpenPicker] = useState<boolean>(false);
  const [printTarget, setPrintTarget] = useState<Activity | null>(null);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    if (localToken) {
      return { Authorization: `Bearer ${localToken}` };
    }
    if (firebaseUser) {
      try {
        const idToken = await firebaseUser.getIdToken();
        if (idToken) return { Authorization: `Bearer ${idToken}` };
      } catch {
        // ignore token fetch failure
      }
    }
    return {};
  }, [firebaseUser, localToken]);

  // Sync HTML dir/lang + dark mode
  useEffect(() => {
    document.documentElement.lang = uiLang;
    document.documentElement.dir = getDirection(uiLang);
    localStorage.setItem('qalamplay_lang_v2', uiLang);
  }, [uiLang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('qalamplay_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Firestore connectivity boot check
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Refresh server activities whenever auth changes
  const refreshServerActivities = useCallback(async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/v1/activities', { headers, credentials: 'same-origin' });
      if (!res.ok) return;
      const data = (await res.json()) as { activities?: Activity[] };
      if (Array.isArray(data.activities)) {
        const remote = data.activities;
        setActivities((prev) => {
          const map = new Map<string, Activity>();
          for (const a of remote) map.set(a.id, a);
          for (const d of DEMO_ACTIVITIES) {
            if (!map.has(d.id)) map.set(d.id, d);
          }
          for (const p of prev) {
            if (!map.has(p.id) && p.isDemoSeed) map.set(p.id, p);
          }
          return Array.from(map.values());
        });
      }
    } catch {
      // ignore network outage
    }
  }, [getAuthHeaders]);

  // Load IndexedDB offline state
  const refreshOfflineState = useCallback(async () => {
    const cached = await getCachedActivities();
    setCachedOfflineIds(cached.map((c) => c.id));
    if (cached.length > 0) {
      setActivities((prev) => {
        const map = new Map(prev.map((a) => [a.id, a]));
        for (const c of cached) {
          if (!map.has(c.id)) map.set(c.id, c);
        }
        return Array.from(map.values());
      });
    }
    const pending = await getPendingSubmissions();
    setPendingSyncCount(pending.length);
  }, []);

  useEffect(() => {
    void refreshOfflineState();
  }, [refreshOfflineState]);

  // Support deep link ?play=<activityId>&assignment=<assignmentId>&autostart=1 and ?view=dashboard (opens auth gate if guest)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const playId = params.get('play');
    const assignmentId = params.get('assignment');
    const auto = params.get('autostart') === '1';
    if (playId) {
      const found = activities.find((a) => a.id === playId) ?? DEMO_ACTIVITIES[0];
      const matchedAsg = assignmentId
        ? assignments.find((a) => a.id === assignmentId)
        : undefined;
      if (found) {
        setPlayingTarget({ activity: found, assignment: matchedAsg, autoStart: auto });
      }
    }
    if (params.get('view') === 'dashboard') {
      setPendingIntent({ kind: 'workspace', tab: 'dashboard' });
    }
  }, []);

  // Restore HttpOnly cookie auth session on boot
  useEffect(() => {
    fetch('/api/v1/auth/me', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean; user?: UserProfile | null; hasPlatformAdmin?: boolean } | null) => {
        if (typeof data?.hasPlatformAdmin === 'boolean') {
          setHasPlatformAdmin(data.hasPlatformAdmin);
        }
        if (data?.authenticated && data.user) {
          setUser({ ...data.user, isDemo: false });
        }
      })
      .catch(() => {})
      .finally(() => {
        setAuthResolved(true);
      });
  }, []);

  // Open auth gate automatically if URL requested ?view=dashboard while unauthenticated
  useEffect(() => {
    if (!authResolved) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'dashboard') {
      if (user) {
        setShowLanding(false);
        setActiveTab(resolvePermittedTab(user, 'dashboard'));
      } else {
        setAuthModalTab('login');
        setAuthModalOpen(true);
      }
    }
  }, [authResolved, user]);

  // Firebase Auth listener + profile provisioning
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) return;

      const userRef = doc(db, 'users', fbUser.uid);
      const isRootEmail = (fbUser.email ?? '').trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
      try {
        const snap = await getDoc(userRef);
        let profile: UserProfile;
        if (!snap.exists()) {
          const initialRole: UserRole = isRootEmail ? 'org_admin' : 'teacher';
          await setDoc(userRef, {
            uid: fbUser.uid,
            displayName: fbUser.displayName || fbUser.email || 'معلم',
            role: initialRole,
            status: 'active',
            language: uiLang,
            avatarUrl: fbUser.photoURL || '/src/assets/images/avatar_educator_demo_1797273140905.jpg',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'users', fbUser.uid, 'private', 'account'), {
            uid: fbUser.uid,
            email: fbUser.email || '',
            planTier: 'free',
            updatedAt: serverTimestamp(),
          });
          profile = {
            id: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || 'معلم',
            role: initialRole,
            language: uiLang,
            avatarUrl: fbUser.photoURL || undefined,
            planTier: 'free',
            status: 'active',
            isPlatformAdmin: isRootEmail,
            isDemo: false,
            createdAt: new Date().toISOString(),
          };
        } else {
          const d = snap.data();
          profile = {
            id: fbUser.uid,
            email: fbUser.email || '',
            displayName: String(d.displayName || fbUser.displayName || 'معلم'),
            role: isRootEmail ? 'org_admin' : ((d.role as UserRole) || 'teacher'),
            orgId: typeof d.orgId === 'string' ? d.orgId : undefined,
            language: (d.language as LanguageCode) || uiLang,
            avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : fbUser.photoURL || undefined,
            planTier: 'free',
            status: d.status === 'suspended' ? 'suspended' : 'active',
            isPlatformAdmin: isRootEmail,
            isDemo: false,
            createdAt: tsToIso(d.createdAt),
          };
        }
        setUser(profile);
        setAuthResolved(true);
      } catch (err) {
        console.warn('Firestore profile bootstrap warning:', err);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    void refreshServerActivities();
  }, [refreshServerActivities, user?.id, user?.role]);

  // Keep studioDraft owner in sync once signed in
  useEffect(() => {
    if (user && !showLanding && activeTab === 'studio' && studioDraft.ownerId === 'guest') {
      setStudioDraft((prev) => ({
        ...prev,
        ownerId: user.id,
        ownerName: user.displayName,
        orgId: user.orgId,
      }));
    }
  }, [activeTab, showLanding, studioDraft.ownerId, user]);

  // Firestore real-time listeners (public published activities + user-owned docs)
  useEffect(() => {
    const publicQ = query(
      collection(db, 'activities'),
      where('visibility', '==', 'public'),
      where('status', '==', 'published'),
    );
    const unsubPublic = onSnapshot(
      publicQ,
      (snap) => {
        const remote = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            ...(data as unknown as Activity),
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          };
        });
        setActivities((prev) => {
          const localOnly = prev.filter((a) => !remote.some((r) => r.id === a.id));
          return [...remote, ...localOnly];
        });
      },
      (err) => console.warn('Public activities listener warning:', err.message),
    );

    if (!firebaseUser) {
      return () => unsubPublic();
    }

    const mineQ = query(collection(db, 'activities'), where('ownerId', '==', firebaseUser.uid));
    const unsubMine = onSnapshot(
      mineQ,
      (snap) => {
        const remote = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            ...(data as unknown as Activity),
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          };
        });
        setActivities((prev) => {
          const others = prev.filter((a) => !remote.some((r) => r.id === a.id));
          return [...remote, ...others];
        });
      },
      (err) => console.warn('User activities listener warning:', err.message),
    );

    const clsQ = query(collection(db, 'classrooms'), where('ownerId', '==', firebaseUser.uid));
    const unsubCls = onSnapshot(
      clsQ,
      (snap) => {
        const remote: Classroom[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          const ids = Array.isArray(data.studentIds) ? (data.studentIds as string[]) : [];
          return {
            id: String(data.id),
            ownerId: String(data.ownerId),
            name: String(data.name),
            subject: String(data.subject || 'عام'),
            gradeLevel: String(data.gradeLevel || 'الصف السادس'),
            inviteCode: String(data.inviteCode),
            students: ids.map((sid) => ({ id: sid, name: sid, joinedAt: tsToIso(data.createdAt) })),
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          };
        });
        if (remote.length > 0) {
          setClassrooms((prev) => [...remote, ...prev.filter((c) => !remote.some((r) => r.id === c.id))]);
        }
      },
      () => {},
    );

    return () => {
      unsubPublic();
      unsubMine();
      unsubCls();
    };
  }, [firebaseUser]);

  useEffect(() => {
    try {
      const nonDemo = submissions.filter((s) => !s.id.startsWith('sub_demo_'));
      localStorage.setItem('qalamplay_local_submissions', JSON.stringify(nonDemo));
    } catch {
      // ignore
    }
  }, [submissions]);

  // Sync queued offline submissions when connectivity returns
  const syncPendingOffline = useCallback(async () => {
    if (!navigator.onLine) return;
    const pending = await getPendingSubmissions();
    for (const sub of pending) {
      try {
        const authHeaders = await getAuthHeaders();
        const res = await fetch('/api/v1/submissions', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'QalamPlay',
            ...authHeaders,
          },
          body: JSON.stringify({
            activityId: sub.activityId,
            activityTitle: sub.activityTitle,
            templateId: sub.templateId,
            assignmentId: sub.assignmentId,
            classroomId: sub.classroomId,
            studentName: sub.studentName,
            score: sub.score,
            maxScore: sub.maxScore,
            accuracy: sub.accuracy,
            durationMs: sub.durationMs,
            attempts: sub.attempts,
          }),
        });
        if (res.ok) {
          await removePendingSubmission(sub.id);
        }
      } catch {
        // retry next online tick
      }
    }
    const remaining = await getPendingSubmissions();
    setPendingSyncCount(remaining.length);
  }, [getAuthHeaders]);

  useEffect(() => {
    if (isOnline) {
      void syncPendingOffline();
    }
  }, [isOnline, syncPendingOffline]);

  // --- Auth Routing Helper ---
  const applyPostAuthNavigation = useCallback(
    (authedUser: UserProfile, intentOverride?: PendingAuthIntent) => {
      const intent = intentOverride ?? pendingIntent;
      setPendingIntent(null);
      setPlayingTarget(null);
      setPrintTarget(null);
      setShowLanding(false);

      if (intent?.kind === 'create') {
        if (canCreateActivities(authedUser)) {
          setStudioDraft(makeFreshActivity(authedUser, uiLang, intent.templateId ?? 'quiz'));
          setStudioOpenPicker(!intent.templateId);
          setActiveTab('studio');
          return;
        }
        setActiveTab(getDefaultWorkspaceTab(authedUser));
        return;
      }

      if (intent?.kind === 'workspace') {
        setActiveTab(resolvePermittedTab(authedUser, intent.tab));
        return;
      }

      setActiveTab(getDefaultWorkspaceTab(authedUser));
    },
    [pendingIntent, uiLang],
  );

  const openStudioWithTemplate = useCallback(
    (templateId?: TemplateId, openPicker = false) => {
      if (!user) {
        setPendingIntent({ kind: 'create', templateId });
        setAuthModalTab('login');
        setAuthModalOpen(true);
        return;
      }
      if (!canCreateActivities(user)) {
        setShowLanding(false);
        setActiveTab(getDefaultWorkspaceTab(user));
        return;
      }
      setShowLanding(false);
      setPlayingTarget(null);
      setPrintTarget(null);
      setStudioDraft(makeFreshActivity(user, uiLang, templateId ?? 'quiz'));
      setStudioOpenPicker(openPicker);
      setActiveTab('studio');
    },
    [uiLang, user],
  );

  const handleEnterWorkspace = useCallback(
    (requestedTab?: NavTab) => {
      if (!user) {
        setPendingIntent({ kind: 'workspace', tab: requestedTab ?? 'dashboard' });
        setAuthModalTab('login');
        setAuthModalOpen(true);
        return;
      }
      setShowLanding(false);
      setPlayingTarget(null);
      setPrintTarget(null);
      setActiveTab(resolvePermittedTab(user, requestedTab));
    },
    [user],
  );

  // --- Handlers ---
  const handleSaveActivity = async (activity: Activity, publish: boolean) => {
    if (!user || !canCreateActivities(user)) {
      throw new Error(
        uiLang === 'ar' ? 'صلاحيات حسابك لا تسمح بإنشاء أو تعديل الأنشطة.' : 'Your role cannot create or edit activities.',
      );
    }
    const existingServer = activities.find((a) => a.id === activity.id && !a.isDemoSeed);
    if (existingServer && !canEditActivity(user, existingServer)) {
      throw new Error(
        uiLang === 'ar' ? 'لا تملك صلاحية تعديل هذا النشاط.' : 'You do not have permission to edit this activity.',
      );
    }

    const cleanAct: Activity = {
      ...activity,
      ownerId: existingServer ? existingServer.ownerId : user.id,
      ownerName: existingServer ? existingServer.ownerName : user.displayName,
      orgId: existingServer ? existingServer.orgId : user.orgId,
      isDemoSeed: false,
      status: publish ? 'published' : 'draft',
      version: activity.version + 1,
      updatedAt: new Date().toISOString(),
    };

    if (firebaseUser) {
      try {
        const ref = doc(db, 'activities', cleanAct.id);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            id: cleanAct.id,
            ownerId: firebaseUser.uid,
            ownerName: cleanAct.ownerName,
            title: cleanAct.title,
            description: cleanAct.description,
            language: cleanAct.language,
            subject: cleanAct.subject,
            gradeLevel: cleanAct.gradeLevel,
            templateId: cleanAct.templateId,
            contentSchemaVersion: 1,
            visibility: cleanAct.visibility,
            status: cleanAct.status,
            version: cleanAct.version,
            content: cleanAct.content,
            settings: cleanAct.settings,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            title: cleanAct.title,
            description: cleanAct.description,
            language: cleanAct.language,
            subject: cleanAct.subject,
            gradeLevel: cleanAct.gradeLevel,
            templateId: cleanAct.templateId,
            visibility: cleanAct.visibility,
            status: cleanAct.status,
            version: cleanAct.version,
            content: cleanAct.content,
            settings: cleanAct.settings,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `activities/${cleanAct.id}`);
      }
    } else {
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/v1/activities', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'QalamPlay',
          ...authHeaders,
        },
        body: JSON.stringify(cleanAct),
      });
      const json = (await res.json()) as { activity?: Activity; error?: string };
      if (!res.ok) {
        throw new Error(json.error || (uiLang === 'ar' ? 'فشل حفظ النشاط' : 'Failed to save activity'));
      }
    }

    setActivities((prev) => {
      const exists = prev.some((a) => a.id === cleanAct.id);
      return exists ? prev.map((a) => (a.id === cleanAct.id ? cleanAct : a)) : [cleanAct, ...prev];
    });
    setStudioDraft(cleanAct);
    if (publish) {
      setNotifications((prev) => [
        {
          id: `not_${Date.now()}`,
          userId: user.id,
          title: uiLang === 'ar' ? 'تم نشر النشاط' : 'Activity Published',
          body: cleanAct.title,
          type: 'system',
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setActiveTab('my_activities');
    }
  };

  const handleDuplicateActivity = (act: Activity) => {
    if (!user || !canDuplicateActivity(user)) {
      setAuthModalOpen(true);
      return;
    }
    const now = new Date().toISOString();
    const copy: Activity = {
      ...structuredClone(act),
      id: `act_${Date.now()}`,
      ownerId: user.id,
      ownerName: user.displayName,
      orgId: user.orgId,
      title: `${act.title} (${uiLang === 'ar' ? 'نسخة' : 'Copy'})`,
      visibility: 'private',
      status: 'draft',
      version: 1,
      isDemoSeed: false,
      attribution: {
        originalActivityId: act.id,
        originalOwnerName: act.ownerName,
        originalTitle: act.title,
      },
      createdAt: now,
      updatedAt: now,
    };
    setActivities((prev) => [copy, ...prev]);
    setStudioDraft(copy);
    setStudioOpenPicker(false);
    setActiveTab('studio');
  };

  const handleDeleteActivity = async (activityId: string) => {
    const target = activities.find((a) => a.id === activityId);
    if (!user || !target || !canDeleteActivity(user, target)) return;

    if (firebaseUser) {
      try {
        await deleteDoc(doc(db, 'activities', activityId));
      } catch {
        // ignore if server-only
      }
    }
    const authHeaders = await getAuthHeaders();
    const res = await fetch(`/api/v1/activities/${activityId}`, {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'QalamPlay', ...authHeaders },
    });
    if (res.ok || res.status === 404) {
      setActivities((prev) => prev.filter((a) => a.id !== activityId));
    }
  };

  const handleToggleFavorite = (activityId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(activityId)
        ? prev.filter((id) => id !== activityId)
        : [...prev, activityId];
      localStorage.setItem('qalamplay_favorites', JSON.stringify(next));
      return next;
    });
  };

  const handleToggleOfflineCache = async (activity: Activity) => {
    if (cachedOfflineIds.includes(activity.id)) {
      await removeCachedActivity(activity.id);
    } else {
      await cacheActivityOffline(activity);
    }
    await refreshOfflineState();
  };

  const handleSubmitResult = async (submission: GameSubmission) => {
    setSubmissions((prev) => [submission, ...prev]);
    setActivities((prev) =>
      prev.map((a) =>
        a.id === submission.activityId ? { ...a, playsCount: (a.playsCount ?? 0) + 1 } : a,
      ),
    );
    if (user) {
      setNotifications((prev) => [
        {
          id: `not_${Date.now()}`,
          userId: user.id,
          title: uiLang === 'ar' ? 'نتيجة نشاط جديدة' : 'New Activity Result',
          body: `${submission.studentName} — ${submission.activityTitle} (${submission.accuracy}%)`,
          type: 'submission',
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    }

    if (!navigator.onLine) {
      await queueOfflineSubmission(submission);
      await refreshOfflineState();
      return;
    }

    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/v1/submissions', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'QalamPlay',
          ...authHeaders,
        },
        body: JSON.stringify({
          activityId: submission.activityId,
          activityTitle: submission.activityTitle,
          templateId: submission.templateId,
          assignmentId: submission.assignmentId,
          classroomId: submission.classroomId,
          studentName: submission.studentName,
          score: submission.score,
          maxScore: submission.maxScore,
          accuracy: submission.accuracy,
          durationMs: submission.durationMs,
          attempts: submission.attempts,
        }),
      });
      if (!res.ok) throw new Error('API submission failed');

      if (firebaseUser) {
        const subRef = doc(db, 'submissions', submission.id);
        await setDoc(subRef, {
          id: submission.id,
          userId: firebaseUser.uid,
          studentName: submission.studentName,
          activityId: submission.activityId,
          ...(submission.assignmentId ? { assignmentId: submission.assignmentId } : {}),
          ...(submission.classroomId ? { classroomId: submission.classroomId } : {}),
          templateId: submission.templateId,
          score: submission.score,
          maxScore: submission.maxScore,
          accuracy: submission.accuracy,
          durationMs: submission.durationMs,
          status: 'completed',
          attempts: submission.attempts,
          createdAt: serverTimestamp(),
        });
      }
    } catch {
      await queueOfflineSubmission(submission);
      await refreshOfflineState();
    }
  };

  const handleCreateClassroom = async (input: { name: string; subject: string; gradeLevel: string }) => {
    if (!user || !canManageClassrooms(user)) return;
    const now = new Date().toISOString();
    const inviteCode = Math.random().toString(36).slice(2, 8).toUpperCase();
    const cls: Classroom = {
      id: `cls_${Date.now()}`,
      ownerId: user.id,
      orgId: user.orgId,
      name: input.name,
      subject: input.subject,
      gradeLevel: input.gradeLevel,
      inviteCode,
      students: [],
      createdAt: now,
      updatedAt: now,
    };
    setClassrooms((prev) => [cls, ...prev]);

    if (firebaseUser) {
      await setDoc(doc(db, 'classrooms', cls.id), {
        id: cls.id,
        ownerId: firebaseUser.uid,
        name: cls.name,
        subject: cls.subject,
        gradeLevel: cls.gradeLevel,
        inviteCode: cls.inviteCode,
        studentIds: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const authHeaders = await getAuthHeaders();
      await fetch('/api/v1/classrooms', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'QalamPlay',
          ...authHeaders,
        },
        body: JSON.stringify(input),
      });
    }
  };

  const handleAddStudent = async (classroomId: string, student: { name: string; email?: string }) => {
    if (!user || !canManageClassrooms(user)) return;
    const newStu = {
      id: `stu_${Date.now()}`,
      name: student.name,
      email: student.email,
      joinedAt: new Date().toISOString(),
    };
    setClassrooms((prev) =>
      prev.map((c) => (c.id === classroomId ? { ...c, students: [...c.students, newStu] } : c)),
    );
  };

  const handleCreateAssignment = async (input: {
    classroomId: string;
    activityId: string;
    title: string;
    dueDate?: string;
    maxAttempts: number;
    timeLimitSec?: number;
    accessCode?: string;
  }) => {
    if (!user || !canManageClassrooms(user)) return;
    const now = new Date().toISOString();
    const asg: Assignment = {
      id: `asg_${Date.now()}`,
      ownerId: user.id,
      ...input,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    setAssignments((prev) => [asg, ...prev]);

    const authHeaders = await getAuthHeaders();
    await fetch('/api/v1/assignments', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'QalamPlay',
        ...authHeaders,
      },
      body: JSON.stringify(input),
    });
  };

  const handleToggleAssignmentStatus = async (
    assignmentId: string,
    newStatus: 'active' | 'closed',
  ) => {
    if (!user || !canManageClassrooms(user)) return;
    const target = assignments.find((a) => a.id === assignmentId);
    const now = new Date().toISOString();
    setAssignments((prev) =>
      prev.map((a) => (a.id === assignmentId ? { ...a, status: newStatus, updatedAt: now } : a)),
    );
    if (!target || target.ownerId === 'demo-teacher-1') return;
    try {
      const authHeaders = await getAuthHeaders();
      await fetch(`/api/v1/assignments/${encodeURIComponent(assignmentId)}/status`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'QalamPlay',
          ...authHeaders,
        },
        body: JSON.stringify({ status: newStatus }),
      });
    } catch {
      // Optimistic local state update remains active
    }
  };

  const handleLocalLogin = async (email: string, password: string) => {
    const res = await fetch('/api/v1/auth/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'QalamPlay' },
      body: JSON.stringify({ email, password }),
    });
    const raw = await res.text();
    let json: { token?: string; user?: UserProfile; error?: string } = {};
    try {
      json = JSON.parse(raw) as { token?: string; user?: UserProfile; error?: string };
    } catch {
      throw new Error(
        uiLang === 'ar'
          ? `استجابة غير متوقعة من خادم المصادقة (${res.status})`
          : `Unexpected auth server response (${res.status})`,
      );
    }
    if (!res.ok || !json.token || !json.user) {
      throw new Error(json.error || (uiLang === 'ar' ? 'فشل تسجيل الدخول' : 'Sign in failed'));
    }
    const loggedUser: UserProfile = { ...json.user, isDemo: false };
    setLocalToken(json.token);
    setUser(loggedUser);
    applyPostAuthNavigation(loggedUser);
  };

  const handleLocalRegister = async (input: {
    email: string;
    password: string;
    displayName: string;
    role: UserRole;
    orgName?: string;
    language: LanguageCode;
  }) => {
    const res = await fetch('/api/v1/auth/register', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'QalamPlay' },
      body: JSON.stringify(input),
    });
    const raw = await res.text();
    let json: { token?: string; user?: UserProfile; error?: string } = {};
    try {
      json = JSON.parse(raw) as { token?: string; user?: UserProfile; error?: string };
    } catch {
      throw new Error(
        uiLang === 'ar'
          ? `استجابة غير متوقعة من خادم التسجيل (${res.status})`
          : `Unexpected registration server response (${res.status})`,
      );
    }
    if (!res.ok || !json.token || !json.user) {
      throw new Error(json.error || (uiLang === 'ar' ? 'فشل إنشاء الحساب' : 'Registration failed'));
    }
    const registeredUser: UserProfile = { ...json.user, isDemo: false };
    setLocalToken(json.token);
    setUser(registeredUser);
    applyPostAuthNavigation(registeredUser);
  };

  const handleGoogleSignIn = async () => {
    const cred = await signInWithGoogle();
    const fbUser = cred.user;
    const isRootEmail = (fbUser.email ?? '').trim().toLowerCase() === PLATFORM_ADMIN_EMAIL;
    const optimisticUser: UserProfile = {
      id: fbUser.uid,
      email: fbUser.email || '',
      displayName: fbUser.displayName || 'معلم',
      role: isRootEmail ? 'org_admin' : 'teacher',
      language: uiLang,
      avatarUrl: fbUser.photoURL || undefined,
      planTier: 'free',
      status: 'active',
      isPlatformAdmin: isRootEmail,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };
    setUser(optimisticUser);
    applyPostAuthNavigation(optimisticUser);
  };

  const handlePasswordRecover = async (email: string): Promise<string> => {
    const res = await fetch('/api/v1/auth/recover', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'QalamPlay' },
      body: JSON.stringify({ email }),
    });
    const json = (await res.json()) as { message?: string; error?: string };
    if (!res.ok) throw new Error(json.error || (uiLang === 'ar' ? 'فشل استعادة كلمة المرور' : 'Recovery failed'));
    return json.message || (uiLang === 'ar' ? 'تم إرسال طلب استعادة كلمة المرور.' : 'Recovery request queued.');
  };

  const handleClaimAdmin = async (passcode?: string) => {
    const authHeaders = await getAuthHeaders();
    const res = await fetch('/api/v1/auth/claim-admin', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'QalamPlay',
        ...authHeaders,
      },
      body: JSON.stringify({ passcode }),
    });
    const json = (await res.json()) as { token?: string; user?: UserProfile; error?: string };
    if (!res.ok || !json.user) {
      throw new Error(json.error || (uiLang === 'ar' ? 'تعذر تفعيل صلاحية الإشراف' : 'Admin claim failed'));
    }
    if (json.token) setLocalToken(json.token);
    setHasPlatformAdmin(true);
    setUser({ ...json.user, isDemo: false });
  };

  const handleSignOut = async () => {
    await fetch('/api/v1/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'QalamPlay' },
    }).catch(() => {});
    setLocalToken(null);
    if (firebaseUser) {
      await signOutFirebase();
    }
    setUser(null);
    setPlayingTarget(null);
    setPrintTarget(null);
    setPendingIntent(null);
    setShowLanding(true);
    setActiveTab('dashboard');
  };

  const handleUpdateProfile = async (patch: {
    displayName?: string;
    orgName?: string;
    language?: LanguageCode;
  }) => {
    if (!user) return;
    setUser((prev) =>
      prev
        ? {
            ...prev,
            displayName: patch.displayName?.trim() || prev.displayName,
            orgName: patch.orgName?.trim() ?? prev.orgName,
            language: patch.language ?? prev.language,
          }
        : null,
    );
    const authHeaders = await getAuthHeaders();
    await fetch('/api/v1/auth/profile', {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'QalamPlay',
        ...authHeaders,
      },
      body: JSON.stringify(patch),
    });
  };

  const dict = t(uiLang);

  const mainContent = useMemo(() => {
    if (printTarget) {
      return (
        <PrintableWorksheetView
          activity={printTarget}
          uiLang={uiLang}
          onBack={() => setPrintTarget(null)}
        />
      );
    }

    if (playingTarget) {
      const defaultLearnerName = !user
        ? uiLang === 'ar'
          ? 'طالب زائر'
          : 'Guest Student'
        : user.displayName;
      const allowEdit = canEditActivity(user, playingTarget.activity);
      const allowQuickAssign = canManageClassrooms(user);

      return (
        <GamePlayerShell
          activity={playingTarget.activity}
          assignment={playingTarget.assignment}
          studentName={defaultLearnerName}
          userId={user?.id ?? 'guest'}
          uiLang={uiLang}
          autoStart={playingTarget.autoStart}
          submissions={submissions}
          classrooms={classrooms}
          onExit={() => setPlayingTarget(null)}
          onEdit={
            allowEdit
              ? () => {
                  setShowLanding(false);
                  setStudioDraft(playingTarget.activity);
                  setStudioOpenPicker(false);
                  setPlayingTarget(null);
                  setActiveTab('studio');
                }
              : undefined
          }
          onPrint={() => {
            setPrintTarget(playingTarget.activity);
            setPlayingTarget(null);
          }}
          onSubmitResult={handleSubmitResult}
          onQuickAssign={allowQuickAssign ? handleCreateAssignment : undefined}
        />
      );
    }

    if (!user) {
      return null;
    }

    const effectiveTab = resolvePermittedTab(user, activeTab);

    switch (effectiveTab) {
      case 'student_home':
        return (
          <StudentPortalView
            user={user}
            uiLang={uiLang}
            activities={activities}
            classrooms={classrooms}
            assignments={assignments}
            submissions={submissions}
            onPlayActivity={(act, asg) => setPlayingTarget({ activity: act, assignment: asg })}
            onOpenCommunity={() => setActiveTab('community')}
          />
        );
      case 'dashboard':
        return (
          <DashboardView
            user={user}
            uiLang={uiLang}
            activities={activities}
            classrooms={classrooms}
            assignments={assignments}
            submissions={submissions}
            onPlayActivity={(act, overrideTpl) =>
              setPlayingTarget({
                activity: overrideTpl ? { ...act, templateId: overrideTpl } : act,
              })
            }
            onCreateActivity={(tplId) => openStudioWithTemplate(tplId, !tplId)}
            onOpenAI={() => setActiveTab('ai')}
            onNavigate={(tab) => {
              if (tab === 'studio') {
                openStudioWithTemplate(undefined, true);
              } else {
                setActiveTab(resolvePermittedTab(user, tab));
              }
            }}
          />
        );
      case 'community':
      case 'my_activities':
        return (
          <ActivityLibraryView
            uiLang={uiLang}
            user={user}
            initialTab={effectiveTab === 'my_activities' ? 'mine' : 'public'}
            activities={activities}
            classrooms={canManageClassrooms(user) ? classrooms : []}
            favoriteIds={favoriteIds}
            collections={collections}
            cachedOfflineIds={cachedOfflineIds}
            onPlay={(act) => setPlayingTarget({ activity: act })}
            onEdit={(act) => {
              if (!canEditActivity(user, act)) return;
              setStudioDraft(act);
              setStudioOpenPicker(false);
              setActiveTab('studio');
            }}
            onDuplicate={handleDuplicateActivity}
            onDelete={handleDeleteActivity}
            onPrint={(act) => setPrintTarget(act)}
            onToggleFavorite={handleToggleFavorite}
            onToggleOfflineCache={handleToggleOfflineCache}
            onCreateCollection={(name) => {
              if (!canCreateActivities(user)) return;
              const now = new Date().toISOString();
              setCollections((prev) => [
                {
                  id: `col_${Date.now()}`,
                  ownerId: user.id,
                  name,
                  activityIds: [],
                  createdAt: now,
                  updatedAt: now,
                },
                ...prev,
              ]);
            }}
            onAddToCollection={(colId, actId) => {
              if (!canCreateActivities(user)) return;
              setCollections((prev) =>
                prev.map((c) =>
                  c.id === colId && !c.activityIds.includes(actId)
                    ? { ...c, activityIds: [...c.activityIds, actId] }
                    : c,
                ),
              );
            }}
            onQuickAssign={handleCreateAssignment}
          />
        );
      case 'studio':
        return (
          <ActivityStudioView
            initialActivity={studioDraft}
            uiLang={uiLang}
            openPickerInitially={studioOpenPicker}
            onSave={handleSaveActivity}
            onPreviewPlay={(draft) => setPlayingTarget({ activity: draft, autoStart: true })}
            onPreviewTemplateExample={(tplId) => {
              const matched = activities.find((a) =>
                getCompatibleTemplates(a.content).some((tpl) => tpl.id === tplId),
              );
              const targetAct = matched
                ? { ...matched, templateId: tplId }
                : makeFreshActivity(user, uiLang, tplId);
              setPlayingTarget({ activity: targetAct, autoStart: true });
            }}
          />
        );
      case 'classrooms':
        return (
          <ClassroomsView
            uiLang={uiLang}
            userId={user.id}
            classrooms={classrooms}
            assignments={assignments}
            activities={activities}
            submissions={submissions}
            onCreateClassroom={handleCreateClassroom}
            onAddStudent={handleAddStudent}
            onCreateAssignment={handleCreateAssignment}
            onToggleAssignmentStatus={handleToggleAssignmentStatus}
            onLaunchAssignment={(act, asg) => setPlayingTarget({ activity: act, assignment: asg })}
          />
        );
      case 'analytics':
        return (
          <AnalyticsView
            uiLang={uiLang}
            activities={activities}
            classrooms={classrooms}
            submissions={submissions}
          />
        );
      case 'ai':
        return (
          <AiAssistantView
            uiLang={uiLang}
            userId={user.id}
            userName={user.displayName}
            getAuthHeaders={getAuthHeaders}
            onOpenInStudio={(draft) => {
              setStudioDraft(draft);
              setStudioOpenPicker(false);
              setActiveTab('studio');
            }}
          />
        );
      case 'admin':
        return (
          <AdminConsoleView
            uiLang={uiLang}
            currentUser={user}
            getAuthHeaders={getAuthHeaders}
            onEditInStudio={(act) => {
              setStudioDraft(act);
              setStudioOpenPicker(false);
              setActiveTab('studio');
            }}
            onPlayActivity={(act) => setPlayingTarget({ activity: act })}
            onActivitiesMutated={refreshServerActivities}
          />
        );
      case 'billing':
        return (
          <BillingView
            uiLang={uiLang}
            user={user}
            activitiesCount={activities.filter((a) => !a.isDemoSeed).length}
            classroomsCount={classrooms.length}
          />
        );
      case 'settings':
        return (
          <AuthSettingsView
            uiLang={uiLang}
            user={user}
            hasPlatformAdmin={hasPlatformAdmin}
            isOnline={isOnline}
            cachedCount={cachedOfflineIds.length}
            pendingSyncCount={pendingSyncCount}
            onGoogleSignIn={handleGoogleSignIn}
            onLocalLogin={handleLocalLogin}
            onLocalRegister={handleLocalRegister}
            onPasswordRecover={handlePasswordRecover}
            onClaimAdmin={handleClaimAdmin}
            onSignOut={handleSignOut}
            onUpdateProfile={handleUpdateProfile}
            onSyncPendingOffline={syncPendingOffline}
          />
        );
    }
  }, [
    activeTab,
    activities,
    assignments,
    cachedOfflineIds,
    classrooms,
    collections,
    favoriteIds,
    getAuthHeaders,
    hasPlatformAdmin,
    isOnline,
    localToken,
    openStudioWithTemplate,
    pendingSyncCount,
    playingTarget,
    printTarget,
    refreshServerActivities,
    studioDraft,
    studioOpenPicker,
    submissions,
    syncPendingOffline,
    uiLang,
    user,
  ]);

  const authGateModalNode = (
    <AuthGateModal
      open={authModalOpen}
      initialTab={authModalTab}
      uiLang={uiLang}
      onClose={() => {
        setAuthModalOpen(false);
        setPendingIntent(null);
      }}
      onGoogleSignIn={handleGoogleSignIn}
      onLocalLogin={handleLocalLogin}
      onLocalRegister={handleLocalRegister}
      onPasswordRecover={handlePasswordRecover}
    />
  );

  // Enforce Mandatory Sign-In before entering AppShell
  if (showLanding || !user) {
    if (playingTarget || printTarget) {
      const isAr = uiLang === 'ar';
      const BackArrow = isAr ? ArrowRight : ArrowLeft;
      const isLearner = Boolean(user && isLearnerOnlyRole(user.role));
      return (
        <>
          <div
            dir={isAr ? 'rtl' : 'ltr'}
            className="min-h-screen bg-[#F4F5FA] text-[#222B52] dark:bg-slate-950 dark:text-slate-100 font-sans"
          >
            <header className="no-print sticky top-0 z-30 border-b border-[#E6E8F0] bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
              <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-3 px-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPlayingTarget(null);
                      setPrintTarget(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E8F0] bg-white px-3 py-1.5 text-xs font-bold text-[#222B52] hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 transition cursor-pointer"
                  >
                    <BackArrow className="h-3.5 w-3.5" />
                    <span>{isAr ? 'العودة إلى الرئيسية' : 'Back to Home'}</span>
                  </button>
                  <div className="hidden sm:block">
                    <RaqenLogo size="sm" variant="horizontal" uiLang={uiLang} />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDarkMode((d) => !d)}
                    aria-label={darkMode ? dict.themeLight : dict.themeDark}
                    className="p-2 rounded-xl border border-[#E6E8F0] bg-white text-[#69718B] dark:border-slate-700 dark:bg-slate-800"
                  >
                    {darkMode ? <Sun className="h-4 w-4 text-[#FFB84D]" /> : <Moon className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setUiLang((l) => (l === 'en' ? 'ar' : 'en'))}
                    className="px-2.5 py-1.5 rounded-xl border border-[#E6E8F0] bg-white text-xs font-bold text-[#6657E8] dark:border-slate-700 dark:bg-slate-800"
                  >
                    {isAr ? 'EN' : 'عربي'}
                  </button>
                  {user ? (
                    <button
                      type="button"
                      onClick={() => handleEnterWorkspace(isLearner ? 'student_home' : 'dashboard')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#6657E8] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#5748D6] transition cursor-pointer"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">
                        {isLearner ? dict.navStudentHome : isAr ? 'لوحة المعلم' : 'Teacher Workspace'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthModalTab('login');
                        setAuthModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#6657E8] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#5748D6] transition cursor-pointer"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      <span>{dict.signIn}</span>
                    </button>
                  )}
                </div>
              </div>
            </header>

            <main className="mx-auto max-w-[1380px] p-4 sm:p-6 lg:p-8">{mainContent}</main>
          </div>
          {authGateModalNode}
        </>
      );
    }

    return (
      <>
        <LandingView
          uiLang={uiLang}
          darkMode={darkMode}
          user={user}
          activities={activities}
          classrooms={classrooms}
          assignments={assignments}
          onToggleLang={() => setUiLang((l) => (l === 'en' ? 'ar' : 'en'))}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onOpenAuth={(mode = 'login') => {
            setPendingIntent(null);
            setAuthModalTab(mode);
            setAuthModalOpen(true);
          }}
          onEnterWorkspace={handleEnterWorkspace}
          onCreateActivity={(tplId) => openStudioWithTemplate(tplId, !tplId)}
          onPlayActivity={(act, overrideTpl, asg) =>
            setPlayingTarget({
              activity: overrideTpl ? { ...act, templateId: overrideTpl } : act,
              assignment: asg,
            })
          }
        />
        {authGateModalNode}
      </>
    );
  }

  return (
    <>
      <AppShell
        uiLang={uiLang}
        darkMode={darkMode}
        activeTab={resolvePermittedTab(user, activeTab)}
        user={user}
        isOnline={isOnline}
        notifications={notifications}
        onChangeTab={(tab) => {
          setPlayingTarget(null);
          setPrintTarget(null);
          setActiveTab(resolvePermittedTab(user, tab));
        }}
        onToggleLang={() => setUiLang((l) => (l === 'en' ? 'ar' : 'en'))}
        onToggleTheme={() => setDarkMode((d) => !d)}
        onCreateNew={() => openStudioWithTemplate(undefined, true)}
        onMarkAllRead={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
        onSignOut={handleSignOut}
        onGoHome={() => {
          setPlayingTarget(null);
          setPrintTarget(null);
          setShowLanding(true);
        }}
      >
        {mainContent}
      </AppShell>
      {authGateModalNode}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QalamPlayPlatform />
    </ErrorBoundary>
  );
}
