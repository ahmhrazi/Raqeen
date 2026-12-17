import { z } from 'zod';
export const RoleSchema = z.enum([
    'teacher',
    'student',
    'school_admin',
    'org_admin',
    'trainer',
    'content_creator',
    'parent',
]);
export const SelfRegisterRoleSchema = z.enum([
    'teacher',
    'student',
    'trainer',
    'content_creator',
    'parent',
]);
export const LanguageSchema = z.enum(['en', 'ar']);
export const RegisterSchema = z.object({
    email: z.string().email().max(254),
    password: z.string().min(8).max(128),
    displayName: z.string().min(2).max(120),
    role: SelfRegisterRoleSchema.default('teacher'),
    language: LanguageSchema.default('ar'),
    orgName: z.string().max(160).optional(),
});
export const LoginSchema = z.object({
    email: z.string().email().max(254),
    password: z.string().min(1).max(128),
});
export const ProfileUpdateSchema = z.object({
    displayName: z.string().min(2).max(120).optional(),
    language: LanguageSchema.optional(),
    orgName: z.string().max(160).optional(),
});
export const AdminUserUpdateSchema = z.object({
    role: RoleSchema.optional(),
    status: z.enum(['active', 'suspended']).optional(),
    orgName: z.string().max(160).optional(),
});
export const AdminActivityModerateSchema = z.object({
    visibility: z.enum(['private', 'organization', 'public']).optional(),
    status: z.enum(['draft', 'published', 'archived']).optional(),
});
export const ActivityInputSchema = z.object({
    id: z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/).optional(),
    title: z.string().min(2).max(180),
    description: z.string().max(1000).default(''),
    language: LanguageSchema,
    subject: z.string().min(1).max(80),
    gradeLevel: z.string().min(1).max(60),
    templateId: z.string().min(1).max(64),
    visibility: z.enum(['private', 'organization', 'public']).default('private'),
    status: z.enum(['draft', 'published', 'archived']).default('draft'),
    content: z.object({
        primaryFamily: z.enum([
            'mcq',
            'pairs',
            'groups',
            'sequence',
            'cloze',
            'words',
            'diagram',
            'equations',
            'speaking',
        ]),
        questions: z.array(z.any()).max(100),
        pairs: z.array(z.any()).max(100),
        groups: z.array(z.any()).max(12),
        sequence: z.array(z.any()).max(50),
        clozeItems: z.array(z.any()).max(50),
        wordItems: z.array(z.any()).max(50),
        diagramImageUrl: z.string().max(1000).optional(),
        diagramPoints: z.array(z.any()).max(30),
        equations: z.array(z.any()).max(50),
        speakingPrompts: z.array(z.any()).max(50),
    }),
    settings: z.object({
        timerMode: z.enum(['none', 'count_up', 'countdown']),
        timeLimitSec: z.number().int().min(0).max(7200),
        shuffleItems: z.boolean(),
        shuffleOptions: z.boolean(),
        showExplanations: z.boolean(),
        soundEnabled: z.boolean(),
        livesCount: z.number().int().min(1).max(10),
        allowRetry: z.boolean(),
        pointsPerCorrect: z.number().int().min(10).max(1000),
        stageTheme: z.enum(['classic', 'chalkboard', 'space', 'ocean', 'wood', 'midnight']).optional(),
    }),
});
export const AiGenerateRequestSchema = z.object({
    topic: z.string().min(2).max(4000),
    language: LanguageSchema.default('ar'),
    subject: z.string().min(1).max(80).default('عام'),
    gradeLevel: z.string().min(1).max(60).default('الصف السادس'),
    contentFamily: z.enum(['mcq', 'pairs', 'groups', 'sequence', 'cloze', 'words', 'equations', 'speaking']).default('mcq'),
    itemCount: z.number().int().min(3).max(15).default(6),
    attachmentMimeType: z.string().max(100).optional(),
    attachmentBase64: z.string().max(6_000_000).optional(),
    documentText: z.string().max(25000).optional(),
});
export const ClassroomInputSchema = z.object({
    name: z.string().min(2).max(140),
    subject: z.string().min(1).max(80),
    gradeLevel: z.string().min(1).max(60),
});
export const AssignmentInputSchema = z.object({
    classroomId: z.string().min(1).max(128),
    activityId: z.string().min(1).max(128),
    title: z.string().min(2).max(180),
    dueDate: z.string().max(40).optional(),
    maxAttempts: z.number().int().min(1).max(100).default(3),
    timeLimitSec: z.number().int().min(0).max(7200).optional(),
    accessCode: z.string().max(24).optional(),
});
export const SubmissionInputSchema = z.object({
    activityId: z.string().min(1).max(128),
    activityTitle: z.string().min(1).max(180),
    templateId: z.string().min(1).max(64),
    assignmentId: z.string().max(128).optional(),
    classroomId: z.string().max(128).optional(),
    studentName: z.string().min(1).max(120).default('Learner'),
    score: z.number().min(0),
    maxScore: z.number().min(0),
    accuracy: z.number().min(0).max(100),
    durationMs: z.number().min(0),
    attempts: z.array(z.object({
        itemId: z.string(),
        prompt: z.string(),
        selectedAnswer: z.string(),
        expectedAnswer: z.string(),
        isCorrect: z.boolean(),
        timeSpentMs: z.number().min(0),
    })).max(200),
});
