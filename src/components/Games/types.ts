import type { Activity, ActivityContent, LanguageCode, QuestionAttempt, TemplateId } from '../../../shared/types.ts';

export interface GameEngineProps {
  activity: Activity;
  content: ActivityContent;
  templateId: TemplateId;
  uiLang: LanguageCode;
  soundEnabled: boolean;
  onComplete: (attempts: QuestionAttempt[], durationMs: number) => void;
}
