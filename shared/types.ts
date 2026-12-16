export type LanguageCode = 'en' | 'ar';

export type UserRole =
  | 'teacher'
  | 'student'
  | 'school_admin'
  | 'org_admin'
  | 'trainer'
  | 'content_creator'
  | 'parent';

export type TemplateId =
  | 'quiz'
  | 'true_or_false'
  | 'gameshow_quiz'
  | 'image_quiz'
  | 'match_up'
  | 'matching_pairs'
  | 'flashcards'
  | 'group_sort'
  | 'rank_order'
  | 'categorize'
  | 'anagram'
  | 'hangman'
  | 'word_search'
  | 'crossword'
  | 'spell_the_word'
  | 'unjumble'
  | 'complete_sentence'
  | 'word_magnets'
  | 'spin_wheel'
  | 'open_the_box'
  | 'flip_tiles'
  | 'maze_chase'
  | 'balloon_pop'
  | 'whack_a_mole'
  | 'airplane'
  | 'labelled_diagram'
  | 'timeline'
  | 'map_challenge'
  | 'equation_builder'
  | 'speaking_cards'
  | 'watch_and_memorize';

export type ContentFamily =
  | 'mcq'
  | 'pairs'
  | 'groups'
  | 'sequence'
  | 'cloze'
  | 'words'
  | 'diagram'
  | 'equations'
  | 'speaking';

export type TemplateCategory =
  | 'assessment'
  | 'memory_matching'
  | 'sorting_sequence'
  | 'word_language'
  | 'chance_reveal'
  | 'arcade_action'
  | 'visual_stem_oral';

export interface McqItem {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  imageUrl?: string;
}

export interface PairItem {
  id: string;
  term: string;
  match: string;
  hint?: string;
  imageUrl?: string;
}

export interface GroupBucket {
  id: string;
  name: string;
  items: string[];
}

export interface SequenceItem {
  id: string;
  label: string;
  dateOrStep?: string;
  detail?: string;
}

export interface ClozeItem {
  id: string;
  /** Sentence with ___ marking the blank(s) */
  sentence: string;
  answers: string[];
  distractors?: string[];
}

export interface WordItem {
  id: string;
  word: string;
  clue: string;
}

export interface DiagramPoint {
  id: string;
  label: string;
  /** Percentage coordinates 0..100 */
  x: number;
  y: number;
  hint?: string;
}

export interface EquationItem {
  id: string;
  prompt: string;
  targetResult: number;
  availableTiles: string[];
  solutionExpression: string;
}

export interface SpeakingPrompt {
  id: string;
  prompt: string;
  sampleResponse?: string;
  keywords?: string[];
}

export interface ActivityContent {
  primaryFamily: ContentFamily;
  questions: McqItem[];
  pairs: PairItem[];
  groups: GroupBucket[];
  sequence: SequenceItem[];
  clozeItems: ClozeItem[];
  wordItems: WordItem[];
  diagramImageUrl?: string;
  diagramPoints: DiagramPoint[];
  equations: EquationItem[];
  speakingPrompts: SpeakingPrompt[];
}

export type StageThemeId =
  | 'classic'
  | 'chalkboard'
  | 'space'
  | 'ocean'
  | 'wood'
  | 'midnight';

export interface GameSettings {
  timerMode: 'none' | 'count_up' | 'countdown';
  timeLimitSec: number;
  shuffleItems: boolean;
  shuffleOptions: boolean;
  showExplanations: boolean;
  soundEnabled: boolean;
  livesCount: number;
  allowRetry: boolean;
  pointsPerCorrect: number;
  stageTheme?: StageThemeId;
}

export interface AttributionInfo {
  originalActivityId: string;
  originalOwnerName: string;
  originalTitle: string;
}

export interface Activity {
  id: string;
  ownerId: string;
  ownerName: string;
  orgId?: string;
  title: string;
  description: string;
  language: LanguageCode;
  subject: string;
  gradeLevel: string;
  templateId: TemplateId;
  contentSchemaVersion: number;
  content: ActivityContent;
  settings: GameSettings;
  visibility: 'private' | 'organization' | 'public';
  status: 'draft' | 'published' | 'archived';
  version: number;
  isDemoSeed?: boolean;
  favoritesCount?: number;
  playsCount?: number;
  attribution?: AttributionInfo;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityVersion {
  id: string;
  activityId: string;
  version: number;
  templateId: TemplateId;
  title: string;
  content: ActivityContent;
  settings: GameSettings;
  createdAt: string;
  createdBy: string;
}

export type AccountStatus = 'active' | 'suspended';

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  orgId?: string;
  orgName?: string;
  language: LanguageCode;
  avatarUrl?: string;
  planTier: 'free' | 'educator_pro' | 'institution';
  status?: AccountStatus;
  isPlatformAdmin?: boolean;
  isDemo?: boolean;
  createdAt: string;
}

export interface Organization {
  id: string;
  ownerId: string;
  name: string;
  type: 'school' | 'university' | 'training_center' | 'publisher';
  defaultLanguage: LanguageCode;
  memberCount: number;
  createdAt: string;
}

export interface ClassroomStudent {
  id: string;
  name: string;
  email?: string;
  joinedAt: string;
}

export interface Classroom {
  id: string;
  ownerId: string;
  orgId?: string;
  name: string;
  subject: string;
  gradeLevel: string;
  inviteCode: string;
  students: ClassroomStudent[];
  createdAt: string;
  updatedAt: string;
}

export interface Assignment {
  id: string;
  ownerId: string;
  classroomId: string;
  activityId: string;
  title: string;
  dueDate?: string;
  maxAttempts: number;
  timeLimitSec?: number;
  accessCode?: string;
  status: 'active' | 'closed';
  createdAt: string;
  updatedAt: string;
}

export interface QuestionAttempt {
  itemId: string;
  prompt: string;
  selectedAnswer: string;
  expectedAnswer: string;
  isCorrect: boolean;
  timeSpentMs: number;
}

export interface GameSubmission {
  id: string;
  userId: string;
  studentName: string;
  activityId: string;
  activityTitle: string;
  templateId: TemplateId;
  assignmentId?: string;
  classroomId?: string;
  score: number;
  maxScore: number;
  accuracy: number;
  durationMs: number;
  status: 'in_progress' | 'completed';
  attempts: QuestionAttempt[];
  synced?: boolean;
  createdAt: string;
}

export interface Collection {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  activityIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: 'assignment' | 'submission' | 'system' | 'ai';
  read: boolean;
  createdAt: string;
}

export interface SubscriptionPlan {
  id: 'free' | 'educator_pro' | 'institution';
  nameEn: string;
  nameAr: string;
  audienceEn: string;
  audienceAr: string;
  monthlyPriceUsd: number;
  activityLimit: number | 'unlimited';
  classLimit: number | 'unlimited';
  aiGenerationsPerMonth: number | 'unlimited';
  offlineSync: boolean;
  printableExports: boolean;
}

export interface InvoiceRecord {
  id: string;
  date: string;
  planName: string;
  amountUsd: number;
  status: 'paid' | 'pending' | 'unconfigured';
}
