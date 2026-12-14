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
import { getDirection, t } from '../shared/i18n.ts';
import { createEmptyContent } from '../shared/transformer.ts';
import { getTemplateById } from '../shared/templates.ts';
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
import { AiAssistantView } from './components/AI/AiAssistantView.tsx';
import { AnalyticsView } from './components/Analytics/AnalyticsView.tsx';
import { AuthSettingsView } from './components/Auth/AuthSettingsView.tsx';
import { BillingView } from './components/Billing/BillingView.tsx';
import { ClassroomsView } from './components/Classrooms/ClassroomsView.tsx';
import { DashboardView } from './components/Dashboard/DashboardView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { GamePlayerShell } from './components/Games/GamePlayerShell.tsx';
import { AppShell, type NavTab } from './components/Layout/AppShell.tsx';
import { ActivityLibraryView } from './components/Library/ActivityLibraryView.tsx';
import { PrintableWorksheetView } from './components/Print/PrintableWorksheetView.tsx';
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

import { getCompatibleTemplates } from '../shared/transformer.ts';

const DEMO_USER: UserProfile = {
  id: 'demo-teacher-1',
  email: 'demo.educator@qalamplay.app',
  displayName: 'أ. ليلى منصور',
  role: 'teacher',
  orgName: 'أكاديمية الآفاق الدولية',
  language: 'ar',
  avatarUrl: '/src/assets/images/avatar_educator_demo_1797273140905.jpg',
  planTier: 'free',
  isDemo: true,
  createdAt: '2026-11-01T08:00:00Z',
};

function tsToIso(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

function makeFreshActivity(user: UserProfile, lang: LanguageCode, templateId: TemplateId = 'quiz'): Activity {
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
    ownerId: user.id,
    ownerName: user.displayName,
    orgId: user.orgId,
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

function QalamPlayPlatform() {
  const isOnline = useOnlineStatus();

  const [uiLang, setUiLang] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem('qalamplay_lang_v2');
    return saved === 'en' ? 'en' : 'ar';
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => localStorage.getItem('qalamplay_theme') === 'dark');

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [user, setUser] = useState<UserProfile>(DEMO_USER);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [localToken, setLocalToken] = useState<string | null>(() => localStorage.getItem('qalamplay_token'));

  const [activities, setActivities] = useState<Activity[]>(() => {
    try {
      const saved = localStorage.getItem('qalamplay_local_activities');
      if (saved) {
        const parsed = JSON.parse(saved) as Activity[];
        return [...parsed, ...DEMO_ACTIVITIES.filter((d) => !parsed.some((p) => p.id === d.id))];
      }
    } catch {
      // ignore
    }
    return DEMO_ACTIVITIES;
  });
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
  const [studioDraft, setStudioDraft] = useState<Activity>(() => makeFreshActivity(DEMO_USER, 'ar'));
  const [studioOpenPicker, setStudioOpenPicker] = useState<boolean>(false);
  const [printTarget, setPrintTarget] = useState<Activity | null>(null);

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

  // Support deep link ?play=<activityId>&autostart=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const playId = params.get('play');
    const auto = params.get('autostart') === '1';
    if (playId) {
      const found = activities.find((a) => a.id === playId) ?? DEMO_ACTIVITIES[0];
      if (found) {
        setPlayingTarget({ activity: found, autoStart: auto });
      }
    }
  }, []);

  // Restore local cookie / bearer auth session on boot
  useEffect(() => {
    const headers: Record<string, string> = {};
    if (localToken) headers.Authorization = `Bearer ${localToken}`;
    fetch('/api/v1/auth/me', { headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: UserProfile } | null) => {
        if (data?.user) {
          setUser({ ...data.user, isDemo: false });
        }
      })
      .catch(() => {});
  }, [localToken]);

  // Firebase Auth listener + profile provisioning
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) return;

      const userRef = doc(db, 'users', fbUser.uid);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid: fbUser.uid,
            displayName: fbUser.displayName || fbUser.email || 'معلم',
            role: 'teacher',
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
          setUser({
            id: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || 'معلم',
            role: 'teacher',
            language: uiLang,
            avatarUrl: fbUser.photoURL || undefined,
            planTier: 'free',
            isDemo: false,
            createdAt: new Date().toISOString(),
          });
        } else {
          const d = snap.data();
          setUser({
            id: fbUser.uid,
            email: fbUser.email || '',
            displayName: String(d.displayName || fbUser.displayName || 'معلم'),
            role: (d.role as UserRole) || 'teacher',
            orgId: typeof d.orgId === 'string' ? d.orgId : undefined,
            language: (d.language as LanguageCode) || uiLang,
            avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : fbUser.photoURL || undefined,
            planTier: 'free',
            isDemo: false,
            createdAt: tsToIso(d.createdAt),
          });
        }
      } catch (err) {
        console.warn('Firestore profile bootstrap warning:', err);
      }
    });
    return () => unsub();
  }, []);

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

  // Persist local activities & submissions fallback so Demo Mode survives reload
  useEffect(() => {
    try {
      const nonSeed = activities.filter((a) => !a.isDemoSeed);
      localStorage.setItem('qalamplay_local_activities', JSON.stringify(nonSeed));
    } catch {
      // ignore quota
    }
  }, [activities]);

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
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Requested-With': 'QalamPlay',
        };
        if (localToken) headers.Authorization = `Bearer ${localToken}`;
        const res = await fetch('/api/v1/submissions', {
          method: 'POST',
          headers,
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
  }, [localToken]);

  useEffect(() => {
    if (isOnline) {
      void syncPendingOffline();
    }
  }, [isOnline, syncPendingOffline]);

  // --- Handlers ---
  const handleSaveActivity = async (activity: Activity, publish: boolean) => {
    const cleanAct: Activity = {
      ...activity,
      ownerId: user.id,
      ownerName: user.displayName,
      isDemoSeed: false,
      status: publish ? 'published' : 'draft',
      version: activity.version + 1,
      updatedAt: new Date().toISOString(),
    };

    setActivities((prev) => {
      const exists = prev.some((a) => a.id === cleanAct.id);
      return exists ? prev.map((a) => (a.id === cleanAct.id ? cleanAct : a)) : [cleanAct, ...prev];
    });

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
    } else if (localToken) {
      const res = await fetch('/api/v1/activities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'QalamPlay',
          Authorization: `Bearer ${localToken}`,
        },
        body: JSON.stringify(cleanAct),
      });
      if (!res.ok) {
        const j = (await res.json()) as { error?: string };
        throw new Error(j.error || (uiLang === 'ar' ? 'فشل حفظ النشاط' : 'Failed to save activity'));
      }
    }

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
    const now = new Date().toISOString();
    const copy: Activity = {
      ...structuredClone(act),
      id: `act_${Date.now()}`,
      ownerId: user.id,
      ownerName: user.displayName,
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
    setActivities((prev) => prev.filter((a) => a.id !== activityId));
    if (firebaseUser) {
      try {
        await deleteDoc(doc(db, 'activities', activityId));
      } catch {
        // ignore if local-only
      }
    } else if (localToken) {
      await fetch(`/api/v1/activities/${activityId}`, {
        method: 'DELETE',
        headers: { 'X-Requested-With': 'QalamPlay', Authorization: `Bearer ${localToken}` },
      });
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

    if (!navigator.onLine) {
      await queueOfflineSubmission(submission);
      await refreshOfflineState();
      return;
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'QalamPlay',
      };
      if (localToken) headers.Authorization = `Bearer ${localToken}`;
      const res = await fetch('/api/v1/submissions', {
        method: 'POST',
        headers,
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
    } else if (localToken) {
      await fetch('/api/v1/classrooms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'QalamPlay',
          Authorization: `Bearer ${localToken}`,
        },
        body: JSON.stringify(input),
      });
    }
  };

  const handleAddStudent = async (classroomId: string, student: { name: string; email?: string }) => {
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

    if (localToken) {
      await fetch('/api/v1/assignments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'QalamPlay',
          Authorization: `Bearer ${localToken}`,
        },
        body: JSON.stringify(input),
      });
    }
  };

  const handleLocalLogin = async (email: string, password: string) => {
    const res = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'QalamPlay' },
      body: JSON.stringify({ email, password }),
    });
    const json = (await res.json()) as { token?: string; user?: UserProfile; error?: string };
    if (!res.ok || !json.token || !json.user) {
      throw new Error(json.error || (uiLang === 'ar' ? 'فشل تسجيل الدخول' : 'Sign in failed'));
    }
    localStorage.setItem('qalamplay_token', json.token);
    setLocalToken(json.token);
    setUser({ ...json.user, isDemo: false });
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
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'QalamPlay' },
      body: JSON.stringify(input),
    });
    const json = (await res.json()) as { token?: string; user?: UserProfile; error?: string };
    if (!res.ok || !json.token || !json.user) {
      throw new Error(json.error || (uiLang === 'ar' ? 'فشل إنشاء الحساب' : 'Registration failed'));
    }
    localStorage.setItem('qalamplay_token', json.token);
    setLocalToken(json.token);
    setUser({ ...json.user, isDemo: false });
  };

  const handlePasswordRecover = async (email: string): Promise<string> => {
    const res = await fetch('/api/v1/auth/recover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'QalamPlay' },
      body: JSON.stringify({ email }),
    });
    const json = (await res.json()) as { message?: string; error?: string };
    if (!res.ok) throw new Error(json.error || (uiLang === 'ar' ? 'فشل استعادة كلمة المرور' : 'Recovery failed'));
    return json.message || (uiLang === 'ar' ? 'تم إرسال طلب استعادة كلمة المرور.' : 'Recovery request queued.');
  };

  const handleSignOut = async () => {
    await fetch('/api/v1/auth/logout', { method: 'POST', headers: { 'X-Requested-With': 'QalamPlay' } }).catch(
      () => {},
    );
    localStorage.removeItem('qalamplay_token');
    setLocalToken(null);
    if (firebaseUser) {
      await signOutFirebase();
    }
    setUser(DEMO_USER);
  };

  const handleUpdateProfile = async (patch: {
    displayName?: string;
    orgName?: string;
    language?: LanguageCode;
  }) => {
    setUser((prev) => ({
      ...prev,
      displayName: patch.displayName?.trim() || prev.displayName,
      orgName: patch.orgName?.trim() ?? prev.orgName,
      language: patch.language ?? prev.language,
    }));
    if (localToken) {
      await fetch('/api/v1/auth/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'QalamPlay',
          Authorization: `Bearer ${localToken}`,
        },
        body: JSON.stringify(patch),
      });
    }
  };

  const dict = t(uiLang);

  const openStudioWithTemplate = (templateId?: TemplateId, openPicker = false) => {
    setPlayingTarget(null);
    setPrintTarget(null);
    setStudioDraft(makeFreshActivity(user, uiLang, templateId ?? 'quiz'));
    setStudioOpenPicker(openPicker);
    setActiveTab('studio');
  };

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
      return (
        <GamePlayerShell
          activity={playingTarget.activity}
          assignment={playingTarget.assignment}
          studentName={user.displayName}
          userId={user.id}
          uiLang={uiLang}
          autoStart={playingTarget.autoStart}
          submissions={submissions}
          classrooms={classrooms}
          onExit={() => setPlayingTarget(null)}
          onEdit={() => {
            setStudioDraft(playingTarget.activity);
            setStudioOpenPicker(false);
            setPlayingTarget(null);
            setActiveTab('studio');
          }}
          onPrint={() => {
            setPrintTarget(playingTarget.activity);
            setPlayingTarget(null);
          }}
          onSubmitResult={handleSubmitResult}
          onQuickAssign={handleCreateAssignment}
        />
      );
    }

    switch (activeTab) {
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
                setActiveTab(tab);
              }
            }}
          />
        );
      case 'community':
      case 'my_activities':
        return (
          <ActivityLibraryView
            uiLang={uiLang}
            userId={user.id}
            initialTab={activeTab === 'my_activities' ? 'mine' : 'public'}
            activities={activities}
            classrooms={classrooms}
            favoriteIds={favoriteIds}
            collections={collections}
            cachedOfflineIds={cachedOfflineIds}
            onPlay={(act) => setPlayingTarget({ activity: act })}
            onEdit={(act) => {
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
            authToken={localToken}
            onOpenInStudio={(draft) => {
              setStudioDraft(draft);
              setStudioOpenPicker(false);
              setActiveTab('studio');
            }}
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
            isOnline={isOnline}
            cachedCount={cachedOfflineIds.length}
            pendingSyncCount={pendingSyncCount}
            onGoogleSignIn={async () => {
              await signInWithGoogle();
            }}
            onLocalLogin={handleLocalLogin}
            onLocalRegister={handleLocalRegister}
            onPasswordRecover={handlePasswordRecover}
            onSignOut={handleSignOut}
            onSwitchDemoRole={(role) => setUser((prev) => ({ ...prev, role, isDemo: true }))}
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
    dict,
    favoriteIds,
    isOnline,
    localToken,
    pendingSyncCount,
    playingTarget,
    printTarget,
    studioDraft,
    studioOpenPicker,
    submissions,
    uiLang,
    user,
  ]);

  return (
    <AppShell
      uiLang={uiLang}
      darkMode={darkMode}
      activeTab={activeTab}
      user={user}
      isOnline={isOnline}
      notifications={notifications}
      onChangeTab={(tab) => {
        setPlayingTarget(null);
        setPrintTarget(null);
        setActiveTab(tab);
      }}
      onToggleLang={() => setUiLang((l) => (l === 'en' ? 'ar' : 'en'))}
      onToggleTheme={() => setDarkMode((d) => !d)}
      onCreateNew={() => openStudioWithTemplate(undefined, true)}
      onMarkAllRead={() =>
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      }
    >
      {mainContent}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QalamPlayPlatform />
    </ErrorBoundary>
  );
}
