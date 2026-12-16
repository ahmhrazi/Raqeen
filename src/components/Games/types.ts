import type {
  Activity,
  ActivityContent,
  LanguageCode,
  QuestionAttempt,
  StageThemeId,
  TemplateId,
} from '../../../shared/types.ts';

export interface GameEngineProps {
  activity: Activity;
  content: ActivityContent;
  templateId: TemplateId;
  uiLang: LanguageCode;
  soundEnabled: boolean;
  stageTheme?: StageThemeId;
  onComplete: (attempts: QuestionAttempt[], durationMs: number) => void;
}
