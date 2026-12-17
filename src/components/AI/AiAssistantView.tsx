import React, { useState } from 'react';
import { AlertCircle, ArrowRight, FileUp, Loader2, Sparkles, Wand2, X } from 'lucide-react';
import { t } from '../../../shared/i18n.ts';
import { createEmptyContent } from '../../../shared/transformer.ts';
import type { Activity, ContentFamily, LanguageCode, TemplateId } from '../../../shared/types.ts';
import { DEFAULT_SETTINGS } from '../../data/seedData.ts';

interface AiAssistantViewProps {
  uiLang: LanguageCode;
  userId: string;
  userName: string;
  getAuthHeaders: () => Promise<Record<string, string>>;
  onOpenInStudio: (activity: Activity) => void;
}

type AiFamily = Exclude<ContentFamily, 'diagram'>;

const FAMILY_TO_TEMPLATE: Record<AiFamily, TemplateId> = {
  mcq: 'quiz',
  pairs: 'match_up',
  groups: 'group_sort',
  sequence: 'rank_order',
  cloze: 'complete_sentence',
  words: 'word_search',
  equations: 'equation_builder',
  speaking: 'speaking_cards',
};

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  uiLang,
  userId,
  userName,
  getAuthHeaders,
  onOpenInStudio,
}) => {
  const dict = t(uiLang);
  const isAr = uiLang === 'ar';

  const [topic, setTopic] = useState('');
  const [targetLang, setTargetLang] = useState<LanguageCode>(uiLang);
  const [subject, setSubject] = useState(isAr ? 'العلوم' : 'Science');
  const [gradeLevel, setGradeLevel] = useState(isAr ? 'الصف السادس' : 'Grade 6');
  const [contentFamily, setContentFamily] = useState<AiFamily>('mcq');
  const [itemCount, setItemCount] = useState(5);
  const [documentText, setDocumentText] = useState('');
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [attachmentMimeType, setAttachmentMimeType] = useState<string | undefined>(undefined);
  const [attachmentBase64, setAttachmentBase64] = useState<string | undefined>(undefined);

  const [attachmentPreviewUrl, setAttachmentPreviewUrl] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedDraft, setGeneratedDraft] = useState<Activity | null>(null);

  const clearAttachment = () => {
    setAttachmentName(null);
    setAttachmentMimeType(undefined);
    setAttachmentBase64(undefined);
    setAttachmentPreviewUrl(null);
  };

  const compressImageToJpeg = async (file: File): Promise<{ mimeType: string; base64: string; dataUrl: string }> => {
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read image file'));
      reader.readAsDataURL(file);
    });
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image'));
      el.src = rawDataUrl;
    });
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        mimeType: file.type === 'image/png' || file.type === 'image/webp' ? file.type : 'image/jpeg',
        base64: rawDataUrl.includes(',') ? rawDataUrl.split(',')[1] : rawDataUrl,
        dataUrl: rawDataUrl,
      };
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);
    const compressedUrl = canvas.toDataURL('image/jpeg', 0.88);
    return {
      mimeType: 'image/jpeg',
      base64: compressedUrl.split(',')[1] ?? '',
      dataUrl: compressedUrl,
    };
  };

  const handleFileChange = async (file: File) => {
    setErrorMsg(null);
    const lowerName = file.name.toLowerCase();
    if (file.type.startsWith('text/') || lowerName.endsWith('.txt') || lowerName.endsWith('.md')) {
      const text = await file.text();
      setDocumentText(text.slice(0, 20000));
      setAttachmentName(file.name);
      setAttachmentMimeType(undefined);
      setAttachmentBase64(undefined);
      setAttachmentPreviewUrl(null);
      return;
    }

    let resolvedMime = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
    if (!resolvedMime) {
      if (lowerName.endsWith('.png')) resolvedMime = 'image/png';
      else if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) resolvedMime = 'image/jpeg';
      else if (lowerName.endsWith('.webp')) resolvedMime = 'image/webp';
      else if (lowerName.endsWith('.pdf')) resolvedMime = 'application/pdf';
    }

    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
    if (!allowed.includes(resolvedMime)) {
      setErrorMsg(
        isAr
          ? 'صيغة الملف غير مدعومة. استخدم صور PNG/JPEG/WEBP أو PDF أو ملفات نصية.'
          : 'Unsupported file format. Please upload PNG, JPEG, WEBP, PDF, or plain text.',
      );
      return;
    }

    if (resolvedMime === 'application/pdf') {
      if (file.size > 3_100_000) {
        setErrorMsg(
          isAr
            ? 'حجم ملف PDF كبير جداً (الحد الأقصى 3 ميغابايت). يرجى ضغط الملف أو نسخ النص.'
            : 'PDF file is too large (max 3 MB). Please compress it or paste lesson text.',
        );
        return;
      }
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const str = String(reader.result);
          resolve(str.includes(',') ? str.split(',')[1] : str);
        };
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });
      setAttachmentName(file.name);
      setAttachmentMimeType(resolvedMime);
      setAttachmentBase64(base64);
      setAttachmentPreviewUrl(null);
      return;
    }

    try {
      const { mimeType, base64, dataUrl } = await compressImageToJpeg(file);
      setAttachmentName(file.name);
      setAttachmentMimeType(mimeType);
      setAttachmentBase64(base64);
      setAttachmentPreviewUrl(dataUrl);
    } catch {
      setErrorMsg(isAr ? 'تعذّرت قراءة الصورة المرفقة.' : 'Could not process the attached image.');
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasAttachment = Boolean(attachmentBase64 || documentText.trim());
    if (topic.trim().length < 2 && !hasAttachment) {
      setErrorMsg(isAr ? 'يرجى كتابة موضوع الدرس أو إرفاق صورة/نص للدرس.' : 'Please enter a topic or attach a lesson image/text.');
      return;
    }
    const effectiveTopic =
      topic.trim().length >= 2
        ? topic.trim()
        : isAr
          ? 'توليد أسئلة وأنشطة تعليمية من الدرس المرفق'
          : 'Generate educational activity strictly from the attached lesson';

    setLoading(true);
    setErrorMsg(null);

    try {
      const authHeaders = await getAuthHeaders();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'QalamPlay',
        ...authHeaders,
      };
      const res = await fetch('/api/v1/ai/generate', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          topic: effectiveTopic,
          language: targetLang,
          subject: subject.trim() || (isAr ? 'عام' : 'General'),
          gradeLevel: gradeLevel.trim() || (isAr ? 'الصف السادس' : 'Grade 6'),
          contentFamily,
          itemCount,
          documentText: documentText.trim() || undefined,
          attachmentMimeType,
          attachmentBase64,
        }),
      });
      const rawText = await res.text();
      let json: { generated?: Record<string, unknown>; error?: string } = {};
      try {
        json = JSON.parse(rawText) as { generated?: Record<string, unknown>; error?: string };
      } catch {
        throw new Error(
          isAr
            ? `استجابة غير متوقعة من الخادم (${res.status}): قد يكون الخادم مشغولاً أو انتهت مهلة الطلب. يرجى المحاولة مرة أخرى.`
            : `Unexpected server response (${res.status}). The server may have timed out or encountered an error. Please try again.`,
        );
      }
      if (!res.ok || !json.generated) {
        throw new Error(json.error || dict.errorGeneric);
      }

      const raw = json.generated;
      const baseContent = createEmptyContent(contentFamily);
      const stamp = Date.now();

      if (Array.isArray(raw.questions)) {
        baseContent.questions = raw.questions.map((q: Record<string, unknown>, i: number) => ({
          id: `ai_q_${stamp}_${i}`,
          prompt: String(q.prompt ?? ''),
          options: Array.isArray(q.options) ? q.options.map(String) : ['A', 'B', 'C', 'D'],
          correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
          explanation: typeof q.explanation === 'string' ? q.explanation : undefined,
        }));
      }
      if (Array.isArray(raw.pairs)) {
        baseContent.pairs = raw.pairs.map((p: Record<string, unknown>, i: number) => ({
          id: `ai_p_${stamp}_${i}`,
          term: String(p.term ?? ''),
          match: String(p.match ?? ''),
          hint: typeof p.hint === 'string' ? p.hint : undefined,
        }));
      }
      if (Array.isArray(raw.groups)) {
        baseContent.groups = raw.groups.map((g: Record<string, unknown>, i: number) => ({
          id: `ai_g_${stamp}_${i}`,
          name: String(g.name ?? ''),
          items: Array.isArray(g.items) ? g.items.map(String) : [],
        }));
      }
      if (Array.isArray(raw.sequence)) {
        baseContent.sequence = raw.sequence.map((s: Record<string, unknown>, i: number) => ({
          id: `ai_s_${stamp}_${i}`,
          label: String(s.label ?? ''),
          dateOrStep: typeof s.dateOrStep === 'string' ? s.dateOrStep : isAr ? `الخطوة ${i + 1}` : `Step ${i + 1}`,
          detail: typeof s.detail === 'string' ? s.detail : undefined,
        }));
      }
      if (Array.isArray(raw.clozeItems)) {
        baseContent.clozeItems = raw.clozeItems.map((c: Record<string, unknown>, i: number) => ({
          id: `ai_c_${stamp}_${i}`,
          sentence: String(c.sentence ?? ''),
          answers: Array.isArray(c.answers) ? c.answers.map(String) : [],
          distractors: Array.isArray(c.distractors) ? c.distractors.map(String) : [],
        }));
      }
      if (Array.isArray(raw.wordItems)) {
        baseContent.wordItems = raw.wordItems.map((w: Record<string, unknown>, i: number) => ({
          id: `ai_w_${stamp}_${i}`,
          word: String(w.word ?? ''),
          clue: String(w.clue ?? ''),
        }));
      }
      if (Array.isArray(raw.equations)) {
        baseContent.equations = raw.equations.map((eq: Record<string, unknown>, i: number) => ({
          id: `ai_eq_${stamp}_${i}`,
          prompt: String(eq.prompt ?? ''),
          targetResult: Number(eq.targetResult ?? 0),
          availableTiles: Array.isArray(eq.availableTiles) ? eq.availableTiles.map(String) : [],
          solutionExpression: String(eq.solutionExpression ?? ''),
        }));
      }
      if (Array.isArray(raw.speakingPrompts)) {
        baseContent.speakingPrompts = raw.speakingPrompts.map((sp: Record<string, unknown>, i: number) => ({
          id: `ai_sp_${stamp}_${i}`,
          prompt: String(sp.prompt ?? ''),
          sampleResponse: typeof sp.sampleResponse === 'string' ? sp.sampleResponse : undefined,
          keywords: Array.isArray(sp.keywords) ? sp.keywords.map(String) : undefined,
        }));
      }

      const now = new Date().toISOString();
      const draft: Activity = {
        id: `act_${stamp}`,
        ownerId: userId,
        ownerName: userName,
        title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : topic.trim(),
        description:
          typeof raw.description === 'string'
            ? raw.description
            : isAr
              ? `نشاط ${subject} مولّد بالذكاء الاصطناعي`
              : `AI-generated ${subject} activity`,
        language: targetLang,
        subject: subject.trim() || (isAr ? 'عام' : 'General'),
        gradeLevel: gradeLevel.trim() || (isAr ? 'الصف السادس' : 'Grade 6'),
        templateId: FAMILY_TO_TEMPLATE[contentFamily],
        contentSchemaVersion: 1,
        content: baseContent,
        settings: { ...DEFAULT_SETTINGS },
        visibility: 'private',
        status: 'draft',
        version: 1,
        createdAt: now,
        updatedAt: now,
      };
      setGeneratedDraft(draft);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : dict.errorGeneric);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
          <Sparkles className="h-5 w-5 text-teal-600" />
          {dict.aiAssistantTitle}
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{dict.aiSubtitle}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
        {/* Generator Prompt Form */}
        <form
          onSubmit={handleGenerate}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isAr ? 'موضوع الدرس أو الهدف التعليمي' : 'Topic or Learning Objective'}
            </label>
            <textarea
              rows={3}
              required={!attachmentBase64 && !documentText.trim()}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={
                isAr
                  ? 'مثال: دورة المياه في الطبيعة للصف الخامس (أو اتركه مختصراً عند إرفاق صورة الدرس)'
                  : 'e.g., Water cycle stages for Grade 5 (optional when attaching a lesson image/PDF)'
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {isAr ? 'نوع النشاط' : 'Content Format'}
              </label>
              <select
                value={contentFamily}
                onChange={(e) => setContentFamily(e.target.value as AiFamily)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="mcq">{isAr ? 'اختيار من متعدد (Quiz)' : 'Multiple Choice Quiz'}</option>
                <option value="pairs">{isAr ? 'بطاقات ومطابقة (Flashcards / Match)' : 'Flashcards & Matching Pairs'}</option>
                <option value="groups">{isAr ? 'تصنيف ومجموعات (Group Sort)' : 'Group Sorting & Categorize'}</option>
                <option value="sequence">{isAr ? 'ترتيب وخط زمني (Rank / Timeline)' : 'Sequence & Timeline'}</option>
                <option value="cloze">{isAr ? 'إكمال الجمل (Cloze)' : 'Complete the Sentence'}</option>
                <option value="words">{isAr ? 'قائمة كلمات وألغاز (Word Search / Crossword)' : 'Vocabulary & Word Puzzles'}</option>
                <option value="equations">{isAr ? 'معادلات رياضية (Equation Builder)' : 'Math Equation Builder'}</option>
                <option value="speaking">{isAr ? 'بطاقات التحدث (Speaking Cards)' : 'Speaking & Oral Cards'}</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {isAr ? 'لغة المحتوى' : 'Output Language'}
              </label>
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value as LanguageCode)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {isAr ? 'المادة' : 'Subject'}
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {isAr ? 'عدد العناصر' : 'Item Count'}
              </label>
              <input
                type="number"
                min={3}
                max={12}
                value={itemCount}
                onChange={(e) => setItemCount(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isAr ? 'نص الدرس أو مستند مصدر (اختياري)' : 'Source Lesson Text or Attachment (optional)'}
            </label>
            <textarea
              rows={3}
              value={documentText}
              onChange={(e) => setDocumentText(e.target.value)}
              placeholder={isAr ? 'الصق فقرة من الكتاب أو المذكرة...' : 'Paste reading passage or study notes...'}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200">
                  <FileUp className="h-3.5 w-3.5 text-teal-600" />
                  {attachmentName ?? (isAr ? 'رفع صورة أو PDF أو ملف نصي' : 'Attach Image / PDF / TXT')}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf,.txt,.md"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileChange(f);
                    }}
                  />
                </label>
                {attachmentName && (
                  <button
                    type="button"
                    onClick={clearAttachment}
                    aria-label={isAr ? 'إزالة الملف المرفق' : 'Remove attachment'}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    <X className="h-3.5 w-3.5" />
                    {isAr ? 'إزالة' : 'Clear'}
                  </button>
                )}
              </div>
              <span className="text-xs text-slate-400">{gradeLevel}</span>
            </div>
            {attachmentPreviewUrl && (
              <div className="mt-2 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-700 dark:bg-slate-800/60">
                <img
                  src={attachmentPreviewUrl}
                  alt={attachmentName ?? 'Attachment preview'}
                  className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                />
                <div className="min-w-0 text-xs text-slate-600 dark:text-slate-300">
                  <div className="truncate font-semibold">{attachmentName}</div>
                  <div className="text-[11px] text-teal-700 dark:text-teal-400">
                    {isAr
                      ? 'سيتم استخراج الأسئلة مباشرة من محتوى هذه الصورة.'
                      : 'Questions will be generated directly from this image.'}
                  </div>
                </div>
              </div>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-slate-500">{dict.aiReviewHint}</span>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              {loading ? dict.loading : dict.aiGenerateBtn}
            </button>
          </div>
        </form>

        {/* Editable Draft Review Panel */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          {!generatedDraft ? (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
              <Sparkles className="mb-3 h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="max-w-sm text-sm text-slate-500">
                {isAr
                  ? 'ستظهر مسودة الأسئلة والعناصر هنا لمراجعتها وتعديلها قبل فتحها في الاستوديو أو نشرها.'
                  : 'Your generated activity draft will appear here for teacher review and inline edits before opening in Activity Studio.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex-1">
                  <input
                    type="text"
                    value={generatedDraft.title}
                    onChange={(e) => setGeneratedDraft({ ...generatedDraft, title: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-base font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <p className="mt-1 text-xs text-slate-500">{generatedDraft.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenInStudio(generatedDraft)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  {isAr ? 'فتح في الاستوديو' : 'Open in Studio'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="max-h-[420px] space-y-2.5 overflow-y-auto pe-1 text-xs">
                {generatedDraft.content.questions.map((q, i) => (
                  <div key={q.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {i + 1}. {q.prompt}
                    </div>
                    <div className="mt-1 text-slate-500">
                      {q.options.map((o, oi) => (oi === q.correctIndex ? `[${o}]` : o)).join(' · ')}
                    </div>
                  </div>
                ))}
                {generatedDraft.content.pairs.map((p, i) => (
                  <div key={p.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <span className="font-semibold text-slate-900 dark:text-white">{i + 1}. {p.term}</span>
                    <span className="mx-2 text-slate-400">→</span>
                    <span className="text-slate-600 dark:text-slate-300">{p.match}</span>
                  </div>
                ))}
                {generatedDraft.content.groups.map((g) => (
                  <div key={g.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <div className="font-semibold text-slate-900 dark:text-white">{g.name}</div>
                    <div className="mt-1 text-slate-500">{g.items.join(', ')}</div>
                  </div>
                ))}
                {generatedDraft.content.wordItems.map((w) => (
                  <div key={w.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <span className="font-mono font-bold text-teal-700 dark:text-teal-400">{w.word}</span>
                    <span className="mx-2 text-slate-400">—</span>
                    <span className="text-slate-600 dark:text-slate-300">{w.clue}</span>
                  </div>
                ))}
                {generatedDraft.content.sequence.map((s, i) => (
                  <div key={s.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <span className="font-mono font-bold">{i + 1}. {s.dateOrStep}</span> — {s.label}
                  </div>
                ))}
                {generatedDraft.content.clozeItems.map((c, i) => (
                  <div key={c.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    {i + 1}. {c.sentence} ({c.answers.join(', ')})
                  </div>
                ))}
                {generatedDraft.content.equations.map((eq, i) => (
                  <div key={eq.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    {i + 1}. {eq.prompt} → <span className="font-mono">{eq.solutionExpression} = {eq.targetResult}</span>
                  </div>
                ))}
                {generatedDraft.content.speakingPrompts.map((sp, i) => (
                  <div key={sp.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <div className="font-semibold">{i + 1}. {sp.prompt}</div>
                    {sp.sampleResponse && <div className="mt-1 text-slate-500">{sp.sampleResponse}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
