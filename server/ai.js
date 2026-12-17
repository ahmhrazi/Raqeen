import { GoogleGenAI } from '@google/genai';
function getGeminiClient() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
        return null;
    }
    return new GoogleGenAI({
        apiKey,
        httpOptions: {
            headers: {
                'User-Agent': 'aistudio-build',
            },
        },
    });
}
function isTransientCapacityError(err) {
    const msg = err instanceof Error ? err.message : String(err);
    const status = err?.status ??
        err?.statusCode;
    return (status === 429 ||
        status === 503 ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('high demand'));
}
function formatGeminiErrorMessage(err) {
    const raw = err instanceof Error ? err.message : String(err);
    let extracted = raw;
    try {
        const parsed = JSON.parse(raw);
        if (parsed?.error?.message) {
            extracted = parsed.error.message;
        }
    }
    catch {
        // raw string
    }
    if (extracted.includes('API_KEY_INVALID') || extracted.includes('PERMISSION_DENIED')) {
        return {
            statusCode: 403,
            message: 'مفتاح Gemini API غير صالح أو لا يملك صلاحية الوصول. يرجى التحقق من Secrets في الإعدادات.',
        };
    }
    if (isTransientCapacityError(err)) {
        return {
            statusCode: 503,
            message: 'خدمة الذكاء الاصطناعي تشهد ضغطاً مؤقتاً حالياً. يرجى المحاولة مرة أخرى بعد لحظات.',
        };
    }
    return {
        statusCode: 500,
        message: extracted || 'تعذّر توليد النشاط عبر الذكاء الاصطناعي.',
    };
}
export async function generateEducationalActivity(params) {
    const ai = getGeminiClient();
    if (!ai) {
        const err = new Error('GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets to use the AI Teaching Assistant.');
        err.statusCode = 503;
        throw err;
    }
    const hasImageOrPdf = Boolean(params.attachmentBase64 &&
        params.attachmentMimeType &&
        ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'].includes(params.attachmentMimeType));
    const hasDocumentText = Boolean(params.documentText?.trim());
    const hasAttachment = hasImageOrPdf || hasDocumentText;
    const langLabel = params.language === 'ar' ? 'Arabic (Modern Standard Arabic)' : 'English';
    let docContext = params.documentText
        ? `\n\nSource Lesson Text:\n${params.documentText.slice(0, 12000)}`
        : '';
    const contentBlocks = [];
    if (params.attachmentBase64 && params.attachmentMimeType) {
        const cleanB64 = params.attachmentBase64.replace(/^data:[^;]+;base64,/, '');
        if (['image/png', 'image/jpeg', 'image/webp'].includes(params.attachmentMimeType)) {
            contentBlocks.push({
                type: 'image',
                mime_type: params.attachmentMimeType,
                data: cleanB64,
            });
        }
        else if (params.attachmentMimeType === 'application/pdf') {
            contentBlocks.push({
                type: 'document',
                mime_type: 'application/pdf',
                data: cleanB64,
            });
        }
        else if (params.attachmentMimeType === 'text/plain') {
            const decodedText = Buffer.from(cleanB64, 'base64').toString('utf8').slice(0, 12000);
            docContext += `\n\nAttached Lesson Text:\n${decodedText}`;
        }
    }
    const systemInstruction = hasAttachment
        ? `You are an expert curriculum designer for interactive classroom activities.
CRITICAL INSTRUCTION: The user attached a lesson image, PDF, or source text. You MUST carefully read every word, heading, definition, formula, and detail from the attached lesson FIRST.
Generate 100% of the activity title, description, and all ${params.itemCount} ${params.contentFamily} items STRICTLY from the actual content inside the attached image/document—EVEN IF the optional Subject ("${params.subject}") or Topic metadata seems generic or refers to a different field.
Never invent unrelated topics. Output strictly in ${langLabel}. Never include HTML tags or markdown code fences.`
        : `You are an expert curriculum designer for interactive classroom activities.
Generate accurate, age-appropriate educational content strictly in ${langLabel}.
Subject: ${params.subject}. Grade level: ${params.gradeLevel}.
Target format: ${params.contentFamily}. Generate exactly ${params.itemCount} high-quality items.
Never include HTML tags or markdown code fences.`;
    const promptText = hasAttachment
        ? `Carefully read ALL text and educational concepts visible in the attached lesson image/document above, and create a ${params.contentFamily} activity with exactly ${params.itemCount} items based STRICTLY on that attached lesson.\nTeacher focus/note: "${params.topic}".${docContext}`
        : `Create an interactive learning activity about: "${params.topic}".${docContext}`;
    contentBlocks.push({ type: 'text', text: promptText });
    const inputPayload = contentBlocks.length === 1 && contentBlocks[0].type === 'text'
        ? contentBlocks[0].text
        : contentBlocks;
    const responseSchema = buildSchemaForFamily(params.contentFamily);
    const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
    let lastError = null;
    for (const model of modelsToTry) {
        for (let attempt = 0; attempt < 2; attempt++) {
            try {
                const interaction = await ai.interactions.create({
                    model,
                    input: inputPayload,
                    system_instruction: systemInstruction,
                    generation_config: {
                        thinking_level: model === 'gemini-3.5-flash-lite'
                            ? hasAttachment
                                ? 'low'
                                : 'minimal'
                            : 'low',
                    },
                    response_format: {
                        type: 'text',
                        mime_type: 'application/json',
                        schema: responseSchema,
                    },
                    store: false,
                });
                const rawText = (interaction.output_text ?? '').trim();
                if (!rawText) {
                    throw new Error('AI returned an empty response.');
                }
                const cleaned = rawText
                    .replace(/^```json\s*/i, '')
                    .replace(/^```\s*/i, '')
                    .replace(/```$/i, '')
                    .trim();
                return JSON.parse(cleaned);
            }
            catch (err) {
                lastError = err;
                if (!isTransientCapacityError(err)) {
                    break;
                }
                if (attempt === 0) {
                    await new Promise((r) => setTimeout(r, 700));
                }
            }
        }
        if (lastError && !isTransientCapacityError(lastError)) {
            break;
        }
    }
    const formatted = formatGeminiErrorMessage(lastError);
    const err = new Error(formatted.message);
    err.statusCode = formatted.statusCode;
    throw err;
}
function buildSchemaForFamily(family) {
    const baseHeader = {
        title: { type: 'string', description: 'Clear concise activity title' },
        description: { type: 'string', description: '1-sentence learning objective' },
    };
    if (family === 'mcq') {
        return {
            type: 'object',
            properties: {
                ...baseHeader,
                questions: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            prompt: { type: 'string' },
                            options: { type: 'array', items: { type: 'string' } },
                            correctIndex: { type: 'integer' },
                            explanation: { type: 'string' },
                        },
                        required: ['prompt', 'options', 'correctIndex', 'explanation'],
                    },
                },
            },
            required: ['title', 'description', 'questions'],
        };
    }
    if (family === 'pairs') {
        return {
            type: 'object',
            properties: {
                ...baseHeader,
                pairs: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            term: { type: 'string' },
                            match: { type: 'string' },
                            hint: { type: 'string' },
                        },
                        required: ['term', 'match'],
                    },
                },
            },
            required: ['title', 'description', 'pairs'],
        };
    }
    if (family === 'groups') {
        return {
            type: 'object',
            properties: {
                ...baseHeader,
                groups: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            name: { type: 'string' },
                            items: { type: 'array', items: { type: 'string' } },
                        },
                        required: ['name', 'items'],
                    },
                },
            },
            required: ['title', 'description', 'groups'],
        };
    }
    if (family === 'sequence') {
        return {
            type: 'object',
            properties: {
                ...baseHeader,
                sequence: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            label: { type: 'string' },
                            dateOrStep: { type: 'string' },
                            detail: { type: 'string' },
                        },
                        required: ['label', 'dateOrStep'],
                    },
                },
            },
            required: ['title', 'description', 'sequence'],
        };
    }
    if (family === 'cloze') {
        return {
            type: 'object',
            properties: {
                ...baseHeader,
                clozeItems: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            sentence: { type: 'string', description: 'Sentence containing ___ for the blank' },
                            answers: { type: 'array', items: { type: 'string' } },
                            distractors: { type: 'array', items: { type: 'string' } },
                        },
                        required: ['sentence', 'answers'],
                    },
                },
            },
            required: ['title', 'description', 'clozeItems'],
        };
    }
    if (family === 'words') {
        return {
            type: 'object',
            properties: {
                ...baseHeader,
                wordItems: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            word: { type: 'string', description: 'Single word or short term without punctuation' },
                            clue: { type: 'string' },
                        },
                        required: ['word', 'clue'],
                    },
                },
            },
            required: ['title', 'description', 'wordItems'],
        };
    }
    if (family === 'equations') {
        return {
            type: 'object',
            properties: {
                ...baseHeader,
                equations: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            prompt: { type: 'string' },
                            targetResult: { type: 'number' },
                            availableTiles: { type: 'array', items: { type: 'string' } },
                            solutionExpression: { type: 'string' },
                        },
                        required: ['prompt', 'targetResult', 'availableTiles', 'solutionExpression'],
                    },
                },
            },
            required: ['title', 'description', 'equations'],
        };
    }
    return {
        type: 'object',
        properties: {
            ...baseHeader,
            speakingPrompts: {
                type: 'array',
                items: {
                    type: 'object',
                    properties: {
                        prompt: { type: 'string' },
                        sampleResponse: { type: 'string' },
                        keywords: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['prompt', 'sampleResponse'],
                },
            },
        },
        required: ['title', 'description', 'speakingPrompts'],
    };
}
