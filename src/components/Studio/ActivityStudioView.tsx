import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ImagePlus,
  LayoutGrid,
  Play,
  Plus,
  Redo2,
  Save,
  Search,
  Sliders,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import { getTemplateById, TEMPLATE_REGISTRY } from '../../../shared/templates.ts';
import { getCompatibleTemplates } from '../../../shared/transformer.ts';
import type {
  Activity,
  LanguageCode,
  StageThemeId,
  TemplateCategory,
  TemplateId,
} from '../../../shared/types.ts';
import { TemplateIllustration } from './TemplateIllustration.tsx';

interface ActivityStudioViewProps {
  initialActivity: Activity;
  uiLang: LanguageCode;
  openPickerInitially?: boolean;
  onSave: (activity: Activity, publish: boolean) => Promise<void>;
  onPreviewPlay: (activity: Activity) => void;
  onPreviewTemplateExample?: (templateId: TemplateId) => void;
}

const PICKER_CATEGORIES: Record<'all' | TemplateCategory, { ar: string; en: string }> = {
  all: { ar: 'كل القوالب (31)', en: 'All Templates (31)' },
  assessment: { ar: 'الاختبارات والمسابقات', en: 'Assessment' },
  memory_matching: { ar: 'الذاكرة والمطابقة', en: 'Memory & Match' },
  sorting_sequence: { ar: 'التصنيف والترتيب', en: 'Sorting & Order' },
  word_language: { ar: 'الكلمات واللغة', en: 'Words & Language' },
  chance_reveal: { ar: 'العجلة والكشف', en: 'Wheel & Reveal' },
  arcade_action: { ar: 'الألعاب التفاعلية', en: 'Arcade' },
  visual_stem_oral: { ar: 'المخططات والرياضيات والتحدث', en: 'Visual, Math & Oral' },
};

const THEME_LABELS: Array<{ id: StageThemeId; ar: string; en: string; swatch: string }> = [
  { id: 'classic', ar: 'كلاسيكي نظيف', en: 'Classic', swatch: '#6657E8' },
  { id: 'chalkboard', ar: 'السبورة المدرسية', en: 'Chalkboard', swatch: '#1E4631' },
  { id: 'space', ar: 'الفضاء', en: 'Space', swatch: '#1E1B4B' },
  { id: 'ocean', ar: 'المحيط', en: 'Ocean', swatch: '#0284C7' },
  { id: 'wood', ar: 'مكتب خشبي', en: 'Wooden Desk', swatch: '#92400E' },
  { id: 'midnight', ar: 'الوضع الليلي', en: 'Midnight', swatch: '#0F172A' },
];

function ensureStarterForTemplate(act: Activity, nextTplId: TemplateId, isAr: boolean): Activity {
  const tpl = getTemplateById(nextTplId);
  const fam = tpl.primaryFamily;
  const content = structuredClone(act.content);
  content.primaryFamily = fam;
  const stamp = Date.now();

  if (fam === 'mcq' && content.questions.length === 0) {
    content.questions = [
      {
        id: `q_${stamp}`,
        prompt: isAr ? 'اكتب سؤالك الأول هنا' : 'Enter your first question here',
        options: isAr
          ? ['الإجابة الصحيحة', 'الخيار الثاني', 'الخيار الثالث', 'الخيار الرابع']
          : ['Correct Option', 'Option B', 'Option C', 'Option D'],
        correctIndex: 0,
      },
    ];
  } else if (fam === 'pairs' && content.pairs.length === 0) {
    content.pairs = [
      {
        id: `p_${stamp}_1`,
        term: isAr ? 'المصطلح الأول' : 'Term 1',
        match: isAr ? 'التعريف المطابق' : 'Definition 1',
      },
      {
        id: `p_${stamp}_2`,
        term: isAr ? 'المصطلح الثاني' : 'Term 2',
        match: isAr ? 'التعريف المطابق' : 'Definition 2',
      },
    ];
  } else if (fam === 'words' && content.wordItems.length === 0) {
    content.wordItems = [
      {
        id: `w_${stamp}_1`,
        word: isAr ? 'العلوم' : 'SCIENCE',
        clue: isAr ? 'مجال المعرفة والتجريب' : 'Study of the natural world',
      },
      {
        id: `w_${stamp}_2`,
        word: isAr ? 'معرفة' : 'ENERGY',
        clue: isAr ? 'القدرة على الفهم والإدراك' : 'Capacity to do work',
      },
    ];
  } else if (fam === 'groups' && content.groups.length === 0) {
    content.groups = [
      {
        id: `g_${stamp}_1`,
        name: isAr ? 'المجموعة الأولى' : 'Group 1',
        items: isAr ? ['عنصر أ', 'عنصر ب'] : ['Item A', 'Item B'],
      },
      {
        id: `g_${stamp}_2`,
        name: isAr ? 'المجموعة الثانية' : 'Group 2',
        items: isAr ? ['عنصر ج', 'عنصر د'] : ['Item C', 'Item D'],
      },
    ];
  } else if (fam === 'sequence' && content.sequence.length === 0) {
    content.sequence = [
      { id: `s_${stamp}_1`, dateOrStep: isAr ? 'الخطوة ١' : 'Step 1', label: isAr ? 'البداية' : 'First step' },
      { id: `s_${stamp}_2`, dateOrStep: isAr ? 'الخطوة ٢' : 'Step 2', label: isAr ? 'التطوير' : 'Second step' },
      { id: `s_${stamp}_3`, dateOrStep: isAr ? 'الخطوة ٣' : 'Step 3', label: isAr ? 'النتيجة' : 'Final step' },
    ];
  } else if (fam === 'cloze' && content.clozeItems.length === 0) {
    content.clozeItems = [
      {
        id: `c_${stamp}`,
        sentence: isAr ? 'تشرق ___ كل صباح من جهة الشرق.' : 'The ___ rises in the east every morning.',
        answers: isAr ? ['الشمس'] : ['sun'],
        distractors: isAr ? ['القمر', 'النجوم'] : ['moon', 'clouds'],
      },
    ];
  } else if (fam === 'diagram' && content.diagramPoints.length === 0) {
    content.diagramImageUrl =
      content.diagramImageUrl || '/src/assets/images/template_science_diagram_1797273138217.jpg';
    content.diagramPoints = [
      { id: `d_${stamp}_1`, label: isAr ? 'النقطة الأولى' : 'Point 1', x: 35, y: 40, hint: '' },
      { id: `d_${stamp}_2`, label: isAr ? 'النقطة الثانية' : 'Point 2', x: 65, y: 60, hint: '' },
    ];
  } else if (fam === 'equations' && content.equations.length === 0) {
    content.equations = [
      {
        id: `eq_${stamp}`,
        prompt: isAr ? 'كوّن معادلة ناتجها 12' : 'Build an expression equal to 12',
        targetResult: 12,
        availableTiles: ['(', '2', '+', '4', ')', '*', '2', '-', '1'],
        solutionExpression: '(2+4)*2',
      },
    ];
  } else if (fam === 'speaking' && content.speakingPrompts.length === 0) {
    content.speakingPrompts = [
      {
        id: `sp_${stamp}`,
        prompt: isAr ? 'تحدّث لمدة دقيقة عن أهم ما تعلمته في الدرس.' : 'Explain the key concept from today’s lesson.',
        sampleResponse: isAr ? 'نموذج إجابة مقترح للمعلم' : 'Model answer reference',
      },
    ];
  }

  return {
    ...act,
    templateId: nextTplId,
    content,
  };
}

export const ActivityStudioView: React.FC<ActivityStudioViewProps> = ({
  initialActivity,
  uiLang,
  openPickerInitially = false,
  onSave,
  onPreviewPlay,
  onPreviewTemplateExample,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';

  const [draft, setDraft] = useState<Activity>(initialActivity);
  const [showPicker, setShowPicker] = useState<boolean>(openPickerInitially);
  const [pickerCategory, setPickerCategory] = useState<'all' | TemplateCategory>('all');
  const [pickerSearch, setPickerSearch] = useState('');
  const [history, setHistory] = useState<Activity[]>([]);
  const [redoStack, setRedoStack] = useState<Activity[]>([]);
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saved'>('idle');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    setDraft(initialActivity);
    setHistory([]);
    setRedoStack([]);
  }, [initialActivity]);

  useEffect(() => {
    setShowPicker(openPickerInitially);
  }, [openPickerInitially]);

  const updateDraft = (updater: (prev: Activity) => Activity) => {
    setDraft((prev) => {
      const next = updater(prev);
      setHistory((h) => [...h.slice(-25), prev]);
      setRedoStack([]);
      return next;
    });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(`qalamplay_studio_draft_${draft.id}`, JSON.stringify(draft));
        setAutosaveStatus('saved');
      } catch {
        // ignore storage quota
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [draft]);

  const undo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setRedoStack((r) => [draft, ...r]);
    setDraft(prev);
  };

  const redo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    setRedoStack((r) => r.slice(1));
    setHistory((h) => [...h, draft]);
    setDraft(next);
  };

  const activeTemplate = useMemo(() => getTemplateById(draft.templateId), [draft.templateId]);
  const compatibleTemplates = useMemo(() => getCompatibleTemplates(draft.content), [draft.content]);

  const pickerTemplates = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return TEMPLATE_REGISTRY.filter((tpl) => {
      if (pickerCategory !== 'all' && tpl.category !== pickerCategory) return false;
      if (q) {
        const hay = `${tpl.nameAr} ${tpl.nameEn} ${tpl.descriptionAr} ${tpl.descriptionEn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pickerCategory, pickerSearch]);

  const selectTemplateFromPicker = (tplId: TemplateId) => {
    updateDraft((prev) => ensureStarterForTemplate(prev, tplId, isAr));
    setShowPicker(false);
    setValidationError(null);
  };

  const validateBeforeSave = (): string | null => {
    if (draft.title.trim().length < 2) {
      return isAr ? 'يرجى إدخال عنوان للنشاط لا يقل عن حرفين.' : 'Please enter an activity title (at least 2 characters).';
    }
    const fam = activeTemplate.primaryFamily;
    if (fam === 'mcq' && draft.content.questions.length === 0) {
      return isAr ? 'أضف سؤالاً واحداً على الأقل قبل الحفظ.' : 'Add at least 1 question before saving.';
    }
    if (fam === 'pairs' && draft.content.pairs.length === 0) {
      return isAr ? 'أضف زوجاً واحداً على الأقل قبل الحفظ.' : 'Add at least 1 term-definition pair before saving.';
    }
    if (fam === 'words' && draft.content.wordItems.length === 0) {
      return isAr ? 'أضف كلمة واحدة على الأقل قبل الحفظ.' : 'Add at least 1 word item before saving.';
    }
    if (fam === 'groups' && draft.content.groups.length === 0) {
      return isAr ? 'أضف مجموعة واحدة على الأقل قبل الحفظ.' : 'Add at least 1 category group before saving.';
    }
    if (fam === 'sequence' && draft.content.sequence.length === 0) {
      return isAr ? 'أضف خطوة واحدة على الأقل قبل الحفظ.' : 'Add at least 1 sequence step before saving.';
    }
    if (fam === 'cloze' && draft.content.clozeItems.length === 0) {
      return isAr ? 'أضف جملة واحدة على الأقل قبل الحفظ.' : 'Add at least 1 sentence item before saving.';
    }
    if (fam === 'diagram' && draft.content.diagramPoints.length === 0) {
      return isAr ? 'أضف نقطة واحدة على الأقل على المخطط.' : 'Add at least 1 diagram point before saving.';
    }
    if (fam === 'equations' && draft.content.equations.length === 0) {
      return isAr ? 'أضف معادلة واحدة على الأقل قبل الحفظ.' : 'Add at least 1 equation challenge before saving.';
    }
    if (fam === 'speaking' && draft.content.speakingPrompts.length === 0) {
      return isAr ? 'أضف بطاقة تحدث واحدة على الأقل.' : 'Add at least 1 speaking prompt before saving.';
    }
    return null;
  };

  const handleSave = async (publish: boolean) => {
    const err = validateBeforeSave();
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    setSaving(true);
    try {
      await onSave(
        {
          ...draft,
          status: publish ? 'published' : 'draft',
          visibility: publish ? 'public' : draft.visibility,
          updatedAt: new Date().toISOString(),
        },
        publish,
      );
    } finally {
      setSaving(false);
    }
  };

  const uploadImageFile = async (file: File, targetKey: string, onSuccess: (url: string) => void) => {
    setUploadingTarget(targetKey);
    setValidationError(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error(isAr ? 'تعذّرت قراءة ملف الصورة' : 'Failed to read image file'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/v1/assets', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'QalamPlay' },
        body: JSON.stringify({
          mimeType: file.type,
          base64Data: base64,
          originalName: file.name,
        }),
      });
      const json = (await res.json()) as { asset?: { url: string }; error?: string };
      if (!res.ok || !json.asset) {
        throw new Error(json.error || (isAr ? 'فشل رفع الصورة' : 'Image upload failed'));
      }
      onSuccess(json.asset.url);
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : isAr ? 'فشل رفع الصورة' : 'Image upload failed');
    } finally {
      setUploadingTarget(null);
    }
  };

  const family = activeTemplate.primaryFamily;

  const itemCount =
    family === 'mcq'
      ? draft.content.questions.length
      : family === 'pairs'
        ? draft.content.pairs.length
        : family === 'words'
          ? draft.content.wordItems.length
          : family === 'groups'
            ? draft.content.groups.length
            : family === 'sequence'
              ? draft.content.sequence.length
              : family === 'cloze'
                ? draft.content.clozeItems.length
                : family === 'diagram'
                  ? draft.content.diagramPoints.length
                  : family === 'equations'
                    ? draft.content.equations.length
                    : draft.content.speakingPrompts.length;

  // --- Wordwall Template Picker Hub ("اختر قالباً لإنشاء نشاطك") ---
  if (showPicker) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">{dict.pickTemplateTitle}</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{dict.pickTemplateSubtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder={isAr ? 'ابحث عن قالب...' : 'Filter templates...'}
                className="w-60 rounded-xl border border-slate-200 bg-slate-50 py-2 ps-9 pe-3 text-xs focus:border-[#6657E8] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowPicker(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 transition hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200"
            >
              {isAr ? 'العودة إلى المحرر' : 'Back to Editor'}
            </button>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
          {(Object.keys(PICKER_CATEGORIES) as Array<'all' | TemplateCategory>).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setPickerCategory(cat)}
              className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition ${
                pickerCategory === cat
                  ? 'bg-[#6657E8] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {isAr ? PICKER_CATEGORIES[cat].ar : PICKER_CATEGORIES[cat].en}
            </button>
          ))}
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {pickerTemplates.map((tpl) => {
            const isSelected = tpl.id === draft.templateId;
            return (
              <div
                key={tpl.id}
                className={`group flex flex-col justify-between overflow-hidden rounded-2xl border bg-white transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900 ${
                  isSelected
                    ? 'border-[#6657E8] ring-2 ring-[#6657E8]/20'
                    : 'border-slate-200 hover:border-[#6657E8]/60 dark:border-slate-800'
                }`}
              >
                <div>
                  <button
                    type="button"
                    onClick={() => selectTemplateFromPicker(tpl.id)}
                    className="block w-full overflow-hidden border-b border-slate-100 aspect-[16/9] dark:border-slate-800"
                  >
                    <TemplateIllustration
                      templateId={tpl.id}
                      className="h-full w-full transition duration-300 group-hover:scale-[1.03]"
                    />
                  </button>
                  <div className="p-4 pb-2">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {isAr ? tpl.nameAr : tpl.nameEn}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {isAr ? tpl.descriptionAr : tpl.descriptionEn}
                    </p>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 px-4 pb-4 pt-2">
                  <button
                    type="button"
                    onClick={() => selectTemplateFromPicker(tpl.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#6657E8] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#155CC2]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {isAr ? 'اختيار القالب' : 'Use Template'}
                  </button>
                  {onPreviewTemplateExample && (
                    <button
                      type="button"
                      onClick={() => onPreviewTemplateExample(tpl.id)}
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-[#6657E8] dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {isAr ? 'تجربة مثال' : 'Example'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Wordwall Clean Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <div className="h-10 w-16 overflow-hidden rounded-lg border border-slate-200 shrink-0 dark:border-slate-700">
            <TemplateIllustration templateId={draft.templateId} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isAr ? activeTemplate.nameAr : activeTemplate.nameEn}
              </span>
              {autosaveStatus === 'saved' && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3.5 w-3.5" />
                  {dict.autosaved}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowPicker(true)}
              className="mt-0.5 inline-flex items-center gap-1 text-xs font-bold text-[#6657E8] hover:underline"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              {isAr ? 'تغيير القالب' : 'Change Template'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={undo}
            disabled={history.length === 0}
            aria-label={dict.undo}
            title={dict.undo}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 p-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-35 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={redoStack.length === 0}
            aria-label={dict.redo}
            title={dict.redo}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 p-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-35 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onPreviewPlay(draft)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200"
          >
            <Play className="h-3.5 w-3.5 text-[#6657E8]" />
            {dict.previewPlay}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Save className="h-3.5 w-3.5" />
            {dict.saveDraft}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#6657E8] px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#155CC2] disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {isAr ? 'تم — نشر النشاط' : dict.savePublish}
          </button>
        </div>
      </div>

      {validationError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Wordwall Single-Sheet Paper Workspace */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        {/* Title Row */}
        <div className="border-b border-slate-100 pb-5 dark:border-slate-800">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="studio-activity-title"
              className="text-xs font-bold text-slate-500 dark:text-slate-400"
            >
              {isAr ? 'عنوان النشاط' : 'Activity Title'}
            </label>
            <span className="font-mono text-xs font-bold text-[#6657E8]">
              {isAr ? `${itemCount} عناصر` : `${itemCount} items`}
            </span>
          </div>
          <input
            id="studio-activity-title"
            type="text"
            value={draft.title}
            placeholder={isAr ? 'اكتب عنوان النشاط التفاعلي هنا...' : 'Enter activity title...'}
            onChange={(e) => updateDraft((p) => ({ ...p, title: e.target.value }))}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-lg font-extrabold text-slate-900 transition focus:border-[#6657E8] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-white"
          />

          {/* Collapsible Options Accordion */}
          <div className="mt-4">
            <button
              type="button"
              aria-expanded={settingsOpen}
              onClick={() => setSettingsOpen((o) => !o)}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#6657E8]/50 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200"
            >
              <span className="inline-flex items-center gap-2">
                <Sliders className="h-3.5 w-3.5 text-[#6657E8]" />
                {isAr
                  ? 'خيارات وإعدادات إضافية (المادة، الصف، السمة البصرية، المؤقت، الخصوصية)'
                  : 'Additional Options & Game Settings'}
              </span>
              <ChevronDown
                className={`h-4 w-4 text-slate-500 transition-transform ${settingsOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {settingsOpen && (
              <div className="mt-3 space-y-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-5 dark:border-slate-800 dark:bg-slate-800/30">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                      {isAr ? 'التعليمات أو الوصف' : 'Instructions / Description'}
                    </label>
                    <input
                      type="text"
                      value={draft.description}
                      onChange={(e) => updateDraft((p) => ({ ...p, description: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                      {isAr ? 'المادة الدراسية' : 'Subject'}
                    </label>
                    <input
                      type="text"
                      value={draft.subject}
                      onChange={(e) => updateDraft((p) => ({ ...p, subject: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                      {isAr ? 'المرحلة / الصف' : 'Grade Level'}
                    </label>
                    <input
                      type="text"
                      value={draft.gradeLevel}
                      onChange={(e) => updateDraft((p) => ({ ...p, gradeLevel: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* Switch compatible template quickly */}
                <div>
                  <div className="mb-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                    {dict.switchTemplate} ({compatibleTemplates.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {compatibleTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => updateDraft((p) => ({ ...p, templateId: tpl.id }))}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          draft.templateId === tpl.id
                            ? 'border-[#6657E8] bg-[#6657E8] text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-[#6657E8]/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        {isAr ? tpl.nameAr : tpl.nameEn}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Stage Theme Visual Selector */}
                <div>
                  <div className="mb-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                    {dict.visualThemes}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
                    {THEME_LABELS.map((th) => {
                      const active = (draft.settings.stageTheme ?? 'classic') === th.id;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              settings: { ...p.settings, stageTheme: th.id },
                            }))
                          }
                          className={`flex items-center gap-2 rounded-xl border p-2 text-xs font-bold transition ${
                            active
                              ? 'border-[#6657E8] bg-[#EEEAFE] text-[#6657E8] dark:bg-blue-950/40 dark:text-blue-300'
                              : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="h-4 w-4 shrink-0 rounded-md"
                            style={{ backgroundColor: th.swatch }}
                          />
                          <span className="truncate">{isAr ? th.ar : th.en}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Timer, Visibility & Gameplay Toggles */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                      {isAr ? 'نظام المؤقت' : 'Timer Mode'}
                    </label>
                    <select
                      value={draft.settings.timerMode}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          settings: {
                            ...p.settings,
                            timerMode: e.target.value as Activity['settings']['timerMode'],
                          },
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      <option value="none">{isAr ? 'بدون مؤقت' : 'None'}</option>
                      <option value="count_up">{isAr ? 'تصاعدي (حساب الوقت)' : 'Count up'}</option>
                      <option value="countdown">{isAr ? 'عد تنازلي (محدود)' : 'Countdown'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                      {isAr ? 'الخصوصية والنشر' : 'Visibility'}
                    </label>
                    <select
                      value={draft.visibility}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          visibility: e.target.value as Activity['visibility'],
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      <option value="public">{isAr ? 'عام في المجتمع' : 'Public'}</option>
                      <option value="organization">{isAr ? 'المدرسة / المؤسسة فقط' : 'Organization Only'}</option>
                      <option value="private">{isAr ? 'خاص بي' : 'Private'}</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    <span>{isAr ? 'خلط الأسئلة' : 'Shuffle Items'}</span>
                    <input
                      type="checkbox"
                      checked={draft.settings.shuffleItems}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          settings: { ...p.settings, shuffleItems: e.target.checked },
                        }))
                      }
                      className="accent-[#6657E8]"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    <span>{isAr ? 'خلط الخيارات' : 'Shuffle Options'}</span>
                    <input
                      type="checkbox"
                      checked={draft.settings.shuffleOptions}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          settings: { ...p.settings, shuffleOptions: e.target.checked },
                        }))
                      }
                      className="accent-[#6657E8]"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    <span>{isAr ? 'إظهار الإجابات' : 'Show Explanations'}</span>
                    <input
                      type="checkbox"
                      checked={draft.settings.showExplanations}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          settings: { ...p.settings, showExplanations: e.target.checked },
                        }))
                      }
                      className="accent-[#6657E8]"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    <span>{isAr ? 'المؤثرات الصوتية' : 'Sound Effects'}</span>
                    <input
                      type="checkbox"
                      checked={draft.settings.soundEnabled}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          settings: { ...p.settings, soundEnabled: e.target.checked },
                        }))
                      }
                      className="accent-[#6657E8]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Numbered Items Content Area */}
        <div className="mt-6 space-y-4">
          {/* 1. MCQ */}
          {family === 'mcq' && (
            <div className="space-y-4">
              {draft.content.questions.map((q, qIdx) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/30"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6657E8] font-mono text-xs font-extrabold text-white">
                        {qIdx + 1}
                      </span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        {isAr ? 'سؤال اختيار متعدد' : 'Multiple Choice Question'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                        <ImagePlus className="h-3.5 w-3.5" />
                        {uploadingTarget === `q_${q.id}`
                          ? isAr
                            ? 'جاري الرفع...'
                            : 'Uploading...'
                          : isAr
                            ? 'صورة'
                            : 'Image'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              uploadImageFile(f, `q_${q.id}`, (url) => {
                                updateDraft((p) => ({
                                  ...p,
                                  content: {
                                    ...p.content,
                                    questions: p.content.questions.map((item, i) =>
                                      i === qIdx ? { ...item, imageUrl: url } : item,
                                    ),
                                  },
                                }));
                              });
                            }
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        aria-label={isAr ? 'نقل للأعلى' : 'Move up'}
                        disabled={qIdx === 0}
                        onClick={() =>
                          updateDraft((p) => {
                            const arr = [...p.content.questions];
                            [arr[qIdx - 1], arr[qIdx]] = [arr[qIdx], arr[qIdx - 1]];
                            return { ...p, content: { ...p.content, questions: arr } };
                          })
                        }
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-white disabled:opacity-30 dark:hover:bg-slate-700"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={isAr ? 'نقل للأسفل' : 'Move down'}
                        disabled={qIdx === draft.content.questions.length - 1}
                        onClick={() =>
                          updateDraft((p) => {
                            const arr = [...p.content.questions];
                            [arr[qIdx + 1], arr[qIdx]] = [arr[qIdx], arr[qIdx + 1]];
                            return { ...p, content: { ...p.content, questions: arr } };
                          })
                        }
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-white disabled:opacity-30 dark:hover:bg-slate-700"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={isAr ? 'حذف السؤال' : 'Delete question'}
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            content: {
                              ...p.content,
                              questions: p.content.questions.filter((_, i) => i !== qIdx),
                            },
                          }))
                        }
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {q.imageUrl && (
                    <div className="mb-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                      <img src={q.imageUrl} alt="" className="h-16 w-24 rounded-lg object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            content: {
                              ...p.content,
                              questions: p.content.questions.map((item, i) =>
                                i === qIdx ? { ...item, imageUrl: undefined } : item,
                              ),
                            },
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        {isAr ? 'إزالة الصورة' : 'Remove image'}
                      </button>
                    </div>
                  )}

                  <input
                    type="text"
                    value={q.prompt}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        content: {
                          ...p.content,
                          questions: p.content.questions.map((item, i) =>
                            i === qIdx ? { ...item, prompt: e.target.value } : item,
                          ),
                        },
                      }))
                    }
                    placeholder={isAr ? 'اكتب نص السؤال هنا...' : 'Question prompt...'}
                    className="mb-3 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-[#6657E8] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const isCorrect = q.correctIndex === optIdx;
                      return (
                        <div
                          key={optIdx}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 transition ${
                            isCorrect
                              ? 'border-emerald-500 bg-emerald-50/70 dark:border-emerald-600 dark:bg-emerald-950/30'
                              : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                          }`}
                        >
                          <input
                            type="radio"
                            aria-label={isAr ? `تعيين الخيار ${optIdx + 1} كإجابة صحيحة` : `Mark option ${optIdx + 1} correct`}
                            name={`correct_${q.id}`}
                            checked={isCorrect}
                            onChange={() =>
                              updateDraft((p) => ({
                                ...p,
                                content: {
                                  ...p.content,
                                  questions: p.content.questions.map((item, i) =>
                                    i === qIdx ? { ...item, correctIndex: optIdx } : item,
                                  ),
                                },
                              }))
                            }
                            className="h-4 w-4 accent-emerald-600"
                          />
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) =>
                              updateDraft((p) => ({
                                ...p,
                                content: {
                                  ...p.content,
                                  questions: p.content.questions.map((item, i) =>
                                    i === qIdx
                                      ? {
                                          ...item,
                                          options: item.options.map((o, oi) =>
                                            oi === optIdx ? e.target.value : o,
                                          ),
                                        }
                                      : item,
                                  ),
                                },
                              }))
                            }
                            className="w-full bg-transparent py-1 text-xs font-semibold text-slate-800 focus:outline-none dark:text-white"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    content: {
                      ...p.content,
                      questions: [
                        ...p.content.questions,
                        {
                          id: `q_${Date.now()}`,
                          prompt: '',
                          options: isAr
                            ? ['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث', 'الخيار الرابع']
                            : ['Option A', 'Option B', 'Option C', 'Option D'],
                          correctIndex: 0,
                        },
                      ],
                    },
                  }))
                }
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-3 text-xs font-bold text-slate-700 transition hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" />
                {isAr ? 'إضافة سؤال جديد' : 'Add Question'}
              </button>
            </div>
          )}

          {/* 2. PAIRS */}
          {family === 'pairs' && (
            <div className="space-y-3">
              {draft.content.pairs.map((pair, idx) => (
                <div
                  key={pair.id}
                  className="grid items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 sm:grid-cols-[32px_1fr_1fr_auto] dark:border-slate-800 dark:bg-slate-800/30"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6657E8] font-mono text-xs font-extrabold text-white">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={pair.term}
                    placeholder={isAr ? 'المصطلح أو البطاقة' : 'Term'}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        content: {
                          ...p.content,
                          pairs: p.content.pairs.map((x, i) => (i === idx ? { ...x, term: e.target.value } : x)),
                        },
                      }))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={pair.match}
                    placeholder={isAr ? 'التعريف / المطابق' : 'Definition / Match'}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        content: {
                          ...p.content,
                          pairs: p.content.pairs.map((x, i) => (i === idx ? { ...x, match: e.target.value } : x)),
                        },
                      }))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    aria-label={isAr ? 'حذف الزوج' : 'Delete pair'}
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        content: { ...p.content, pairs: p.content.pairs.filter((_, i) => i !== idx) },
                      }))
                    }
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    content: {
                      ...p.content,
                      pairs: [...p.content.pairs, { id: `p_${Date.now()}`, term: '', match: '' }],
                    },
                  }))
                }
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-3 text-xs font-bold text-slate-700 transition hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" />
                {isAr ? 'إضافة زوج مطابقة' : 'Add Pair'}
              </button>
            </div>
          )}

          {/* 3. WORDS */}
          {family === 'words' && (
            <div className="space-y-3">
              {draft.content.wordItems.map((w, idx) => (
                <div
                  key={w.id}
                  className="grid items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 sm:grid-cols-[32px_180px_1fr_auto] dark:border-slate-800 dark:bg-slate-800/30"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6657E8] font-mono text-xs font-extrabold text-white">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={w.word}
                    placeholder={isAr ? 'الكلمة' : 'Word'}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        content: {
                          ...p.content,
                          wordItems: p.content.wordItems.map((x, i) => (i === idx ? { ...x, word: e.target.value } : x)),
                        },
                      }))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={w.clue}
                    placeholder={isAr ? 'التلميح أو الدليل' : 'Clue'}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        content: {
                          ...p.content,
                          wordItems: p.content.wordItems.map((x, i) => (i === idx ? { ...x, clue: e.target.value } : x)),
                        },
                      }))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    aria-label={isAr ? 'حذف الكلمة' : 'Delete word'}
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        content: { ...p.content, wordItems: p.content.wordItems.filter((_, i) => i !== idx) },
                      }))
                    }
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    content: {
                      ...p.content,
                      wordItems: [...p.content.wordItems, { id: `w_${Date.now()}`, word: '', clue: '' }],
                    },
                  }))
                }
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-3 text-xs font-bold text-slate-700 transition hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" />
                {isAr ? 'إضافة كلمة جديدة' : 'Add Word'}
              </button>
            </div>
          )}

          {/* 4. GROUPS */}
          {family === 'groups' && (
            <div className="space-y-3">
              {draft.content.groups.map((grp, idx) => (
                <div
                  key={grp.id}
                  className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#6657E8] font-mono text-xs font-extrabold text-white">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={grp.name}
                      placeholder={isAr ? 'اسم المجموعة' : 'Group Name'}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          content: {
                            ...p.content,
                            groups: p.content.groups.map((g, i) => (i === idx ? { ...g, name: e.target.value } : g)),
                          },
                        }))
                      }
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      aria-label={isAr ? 'حذف المجموعة' : 'Delete group'}
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          content: {
                            ...p.content,
                            groups: p.content.groups.filter((_, i) => i !== idx),
                          },
                        }))
                      }
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={grp.items.join('، ')}
                    placeholder={isAr ? 'اكتب العناصر مفصولة بفاصلة: عنصر1، عنصر2' : 'Comma-separated items: item1, item2'}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        content: {
                          ...p.content,
                          groups: p.content.groups.map((g, i) =>
                            i === idx
                              ? { ...g, items: e.target.value.split(/[,،]/).map((s) => s.trim()).filter(Boolean) }
                              : g,
                          ),
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    content: {
                      ...p.content,
                      groups: [
                        ...p.content.groups,
                        { id: `g_${Date.now()}`, name: isAr ? 'مجموعة جديدة' : 'New Group', items: [] },
                      ],
                    },
                  }))
                }
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-3 text-xs font-bold text-slate-700 transition hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" />
                {isAr ? 'إضافة مجموعة جديدة' : 'Add Group'}
              </button>
            </div>
          )}

          {/* 5. SEQUENCE */}
          {family === 'sequence' && (
            <div className="space-y-3">
              {draft.content.sequence.map((seq, idx) => (
                <div
                  key={seq.id}
                  className="grid items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 sm:grid-cols-[32px_130px_1fr_auto] dark:border-slate-800 dark:bg-slate-800/30"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6657E8] font-mono text-xs font-extrabold text-white">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={seq.dateOrStep ?? ''}
                    placeholder={isAr ? 'الخطوة / التاريخ' : 'Step / Date'}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        content: {
                          ...p.content,
                          sequence: p.content.sequence.map((s, i) => (i === idx ? { ...s, dateOrStep: e.target.value } : s)),
                        },
                      }))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={seq.label}
                    placeholder={isAr ? 'وصف الحدث أو الخطوة' : 'Step description'}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        content: {
                          ...p.content,
                          sequence: p.content.sequence.map((s, i) => (i === idx ? { ...s, label: e.target.value } : s)),
                        },
                      }))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    aria-label={isAr ? 'حذف الخطوة' : 'Delete step'}
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        content: { ...p.content, sequence: p.content.sequence.filter((_, i) => i !== idx) },
                      }))
                    }
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    content: {
                      ...p.content,
                      sequence: [
                        ...p.content.sequence,
                        {
                          id: `s_${Date.now()}`,
                          dateOrStep: isAr ? `الخطوة ${p.content.sequence.length + 1}` : `Step ${p.content.sequence.length + 1}`,
                          label: '',
                        },
                      ],
                    },
                  }))
                }
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-3 text-xs font-bold text-slate-700 transition hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" />
                {isAr ? 'إضافة خطوة جديدة' : 'Add Step'}
              </button>
            </div>
          )}

          {/* 6. CLOZE */}
          {family === 'cloze' && (
            <div className="space-y-3">
              {draft.content.clozeItems.map((cl, idx) => (
                <div
                  key={cl.id}
                  className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#6657E8] font-mono text-xs font-extrabold text-white">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={cl.sentence}
                      placeholder={isAr ? 'الجملة مع وضع ___ مكان الفراغ' : 'Sentence with ___ blank'}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          content: {
                            ...p.content,
                            clozeItems: p.content.clozeItems.map((c, i) => (i === idx ? { ...c, sentence: e.target.value } : c)),
                          },
                        }))
                      }
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      aria-label={isAr ? 'حذف الجملة' : 'Delete sentence'}
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          content: { ...p.content, clozeItems: p.content.clozeItems.filter((_, i) => i !== idx) },
                        }))
                      }
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={cl.answers.join('، ')}
                      placeholder={isAr ? 'الكلمة الصحيحة' : 'Correct answer'}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          content: {
                            ...p.content,
                            clozeItems: p.content.clozeItems.map((c, i) =>
                              i === idx
                                ? { ...c, answers: e.target.value.split(/[,،]/).map((s) => s.trim()).filter(Boolean) }
                                : c,
                            ),
                          },
                        }))
                      }
                      className="rounded-xl border border-emerald-200 bg-emerald-50/40 px-3 py-2 text-xs font-semibold dark:border-emerald-800 dark:bg-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={(cl.distractors ?? []).join('، ')}
                      placeholder={isAr ? 'مشتتات (اختياري)' : 'Distractors (comma separated)'}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          content: {
                            ...p.content,
                            clozeItems: p.content.clozeItems.map((c, i) =>
                              i === idx
                                ? { ...c, distractors: e.target.value.split(/[,،]/).map((s) => s.trim()).filter(Boolean) }
                                : c,
                            ),
                          },
                        }))
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    content: {
                      ...p.content,
                      clozeItems: [
                        ...p.content.clozeItems,
                        { id: `c_${Date.now()}`, sentence: isAr ? 'اكتب الجملة مع ___ هنا.' : 'Write sentence with ___ here.', answers: [''], distractors: [] },
                      ],
                    },
                  }))
                }
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-3 text-xs font-bold text-slate-700 transition hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" />
                {isAr ? 'إضافة جملة جديدة' : 'Add Sentence'}
              </button>
            </div>
          )}

          {/* 7. DIAGRAM */}
          {family === 'diagram' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/30">
                <div className="flex-1 min-w-[220px]">
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {isAr ? 'رابط صورة المخطط أو الخريطة' : 'Diagram / Map Image URL'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={draft.content.diagramImageUrl ?? ''}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        content: { ...p.content, diagramImageUrl: e.target.value },
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 self-end rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  <ImagePlus className="h-4 w-4 text-[#6657E8]" />
                  {uploadingTarget === 'diagram' ? (isAr ? 'جاري الرفع...' : 'Uploading...') : isAr ? 'رفع صورة المخطط' : 'Upload Image'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        uploadImageFile(f, 'diagram', (url) => {
                          updateDraft((p) => ({
                            ...p,
                            content: { ...p.content, diagramImageUrl: url },
                          }));
                        });
                      }
                    }}
                  />
                </label>
              </div>

              {draft.content.diagramImageUrl && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-500">
                    {isAr
                      ? 'انقر في أي مكان على الصورة لإضافة دبوس تسمية جديد بالإحداثيات الدقيقة:'
                      : 'Click anywhere on the image to add a new labelled pin:'}
                  </p>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
                      const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
                      updateDraft((p) => ({
                        ...p,
                        content: {
                          ...p.content,
                          diagramPoints: [
                            ...p.content.diagramPoints,
                            {
                              id: `d_${Date.now()}`,
                              label: isAr ? `نقطة ${p.content.diagramPoints.length + 1}` : `Pin ${p.content.diagramPoints.length + 1}`,
                              x: Math.max(5, Math.min(95, x)),
                              y: Math.max(5, Math.min(95, y)),
                              hint: '',
                            },
                          ],
                        },
                      }));
                    }}
                    className="relative mx-auto max-w-2xl cursor-crosshair overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700"
                  >
                    <img src={draft.content.diagramImageUrl} alt="" className="w-full object-cover" />
                    {draft.content.diagramPoints.map((pt, idx) => (
                      <div
                        key={pt.id}
                        style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#6657E8] font-mono text-xs font-extrabold text-white shadow-md"
                      >
                        {idx + 1}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {draft.content.diagramPoints.map((pt, idx) => (
                <div
                  key={pt.id}
                  className="grid items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-[32px_1fr_80px_80px_auto] dark:border-slate-800 dark:bg-slate-800/30"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6657E8] font-mono text-xs font-extrabold text-white">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={pt.label}
                    placeholder={isAr ? 'التسمية' : 'Label'}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        content: {
                          ...p.content,
                          diagramPoints: p.content.diagramPoints.map((d, i) => (i === idx ? { ...d, label: e.target.value } : d)),
                        },
                      }))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    type="number"
                    aria-label="X%"
                    value={pt.x}
                    min={5}
                    max={95}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        content: {
                          ...p.content,
                          diagramPoints: p.content.diagramPoints.map((d, i) => (i === idx ? { ...d, x: Number(e.target.value) } : d)),
                        },
                      }))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-2 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    type="number"
                    aria-label="Y%"
                    value={pt.y}
                    min={5}
                    max={95}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        content: {
                          ...p.content,
                          diagramPoints: p.content.diagramPoints.map((d, i) => (i === idx ? { ...d, y: Number(e.target.value) } : d)),
                        },
                      }))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-2 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    aria-label={isAr ? 'حذف النقطة' : 'Delete point'}
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        content: { ...p.content, diagramPoints: p.content.diagramPoints.filter((_, i) => i !== idx) },
                      }))
                    }
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    content: {
                      ...p.content,
                      diagramPoints: [
                        ...p.content.diagramPoints,
                        { id: `d_${Date.now()}`, label: '', x: 50, y: 50, hint: '' },
                      ],
                    },
                  }))
                }
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-3 text-xs font-bold text-slate-700 transition hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" />
                {isAr ? 'إضافة نقطة تسمية' : 'Add Pin'}
              </button>
            </div>
          )}

          {/* 8. EQUATIONS */}
          {family === 'equations' && (
            <div className="space-y-3">
              {draft.content.equations.map((eq, idx) => (
                <div
                  key={eq.id}
                  className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30"
                >
                  <div className="grid items-center gap-2 sm:grid-cols-[32px_1fr_100px_auto]">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6657E8] font-mono text-xs font-extrabold text-white">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={eq.prompt}
                      placeholder={isAr ? 'وصف التحدي الرياضي' : 'Prompt'}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          content: {
                            ...p.content,
                            equations: p.content.equations.map((x, i) => (i === idx ? { ...x, prompt: e.target.value } : x)),
                          },
                        }))
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <input
                      type="number"
                      value={eq.targetResult}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          content: {
                            ...p.content,
                            equations: p.content.equations.map((x, i) =>
                              i === idx ? { ...x, targetResult: Number(e.target.value) } : x,
                            ),
                          },
                        }))
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      aria-label={isAr ? 'حذف المعادلة' : 'Delete equation'}
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          content: { ...p.content, equations: p.content.equations.filter((_, i) => i !== idx) },
                        }))
                      }
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      dir="ltr"
                      value={eq.availableTiles.join(', ')}
                      placeholder="Tiles: 3, +, 5, *, 2"
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          content: {
                            ...p.content,
                            equations: p.content.equations.map((x, i) =>
                              i === idx
                                ? { ...x, availableTiles: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) }
                                : x,
                            ),
                          },
                        }))
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={eq.solutionExpression}
                      placeholder="Solution e.g. (3+5)*2"
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          content: {
                            ...p.content,
                            equations: p.content.equations.map((x, i) =>
                              i === idx ? { ...x, solutionExpression: e.target.value } : x,
                            ),
                          },
                        }))
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    content: {
                      ...p.content,
                      equations: [
                        ...p.content.equations,
                        {
                          id: `eq_${Date.now()}`,
                          prompt: isAr ? 'معادلة جديدة' : 'New challenge',
                          targetResult: 10,
                          availableTiles: ['2', '*', '5', '+'],
                          solutionExpression: '2*5',
                        },
                      ],
                    },
                  }))
                }
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-3 text-xs font-bold text-slate-700 transition hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" />
                {isAr ? 'إضافة معادلة' : 'Add Equation'}
              </button>
            </div>
          )}

          {/* 9. SPEAKING */}
          {family === 'speaking' && (
            <div className="space-y-3">
              {draft.content.speakingPrompts.map((sp, idx) => (
                <div
                  key={sp.id}
                  className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#6657E8] font-mono text-xs font-extrabold text-white">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={sp.prompt}
                      placeholder={isAr ? 'سؤال أو موضوع التحدث' : 'Speaking prompt'}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          content: {
                            ...p.content,
                            speakingPrompts: p.content.speakingPrompts.map((x, i) =>
                              i === idx ? { ...x, prompt: e.target.value } : x,
                            ),
                          },
                        }))
                      }
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      aria-label={isAr ? 'حذف البطاقة' : 'Delete prompt'}
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          content: { ...p.content, speakingPrompts: p.content.speakingPrompts.filter((_, i) => i !== idx) },
                        }))
                      }
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={sp.sampleResponse ?? ''}
                    placeholder={isAr ? 'إجابة استرشادية (اختياري)' : 'Sample response (optional)'}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        content: {
                          ...p.content,
                          speakingPrompts: p.content.speakingPrompts.map((x, i) =>
                            i === idx ? { ...x, sampleResponse: e.target.value } : x,
                          ),
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    content: {
                      ...p.content,
                      speakingPrompts: [
                        ...p.content.speakingPrompts,
                        { id: `sp_${Date.now()}`, prompt: '', sampleResponse: '' },
                      ],
                    },
                  }))
                }
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-3 text-xs font-bold text-slate-700 transition hover:border-[#6657E8] hover:text-[#6657E8] dark:border-slate-700 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" />
                {isAr ? 'إضافة بطاقة تحدث' : 'Add Speaking Card'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
