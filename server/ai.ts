import { GoogleGenAI, Type } from '@google/genai';
import type { ContentFamily, LanguageCode } from '../shared/types.ts';

function getGeminiClient(): GoogleGenAI | null {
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

export interface AiGenerateParams {
  topic: string;
  language: LanguageCode;
  subject: string;
  gradeLevel: string;
  contentFamily: Exclude<ContentFamily, 'diagram'>;
  itemCount: number;
  attachmentMimeType?: string;
  attachmentBase64?: string;
  documentText?: string;
}

export async function generateEducationalActivity(params: AiGenerateParams) {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets to use the AI Teaching Assistant.',
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const langLabel = params.language === 'ar' ? 'Arabic (Modern Standard Arabic)' : 'English';
  const docContext = params.documentText
    ? `\n\nSource Lesson Text:\n${params.documentText.slice(0, 12000)}`
    : '';

  const systemInstruction = `You are an expert curriculum designer for interactive classroom activities.
Generate accurate, age-appropriate educational content strictly in ${langLabel}.
Subject: ${params.subject}. Grade level: ${params.gradeLevel}.
Target format: ${params.contentFamily}. Generate exactly ${params.itemCount} high-quality items.
Never include HTML tags or markdown code fences.`;

  const promptText = `Create an interactive learning activity about: "${params.topic}".${docContext}`;

  const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
  if (params.attachmentBase64 && params.attachmentMimeType) {
    const allowedMime = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain'];
    if (allowedMime.includes(params.attachmentMimeType)) {
      parts.push({
        inlineData: {
          mimeType: params.attachmentMimeType,
          data: params.attachmentBase64,
        },
      });
    }
  }
  parts.push({ text: promptText });

  const responseSchema = buildSchemaForFamily(params.contentFamily);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema,
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('AI returned an empty response.');
  }

  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  return parsed;
}

function buildSchemaForFamily(family: AiGenerateParams['contentFamily']) {
  const baseHeader = {
    title: { type: Type.STRING, description: 'Clear concise activity title' },
    description: { type: Type.STRING, description: '1-sentence learning objective' },
  };

  if (family === 'mcq') {
    return {
      type: Type.OBJECT,
      properties: {
        ...baseHeader,
        questions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              prompt: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctIndex: { type: Type.INTEGER },
              explanation: { type: Type.STRING },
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
      type: Type.OBJECT,
      properties: {
        ...baseHeader,
        pairs: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              term: { type: Type.STRING },
              match: { type: Type.STRING },
              hint: { type: Type.STRING },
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
      type: Type.OBJECT,
      properties: {
        ...baseHeader,
        groups: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              items: { type: Type.ARRAY, items: { type: Type.STRING } },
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
      type: Type.OBJECT,
      properties: {
        ...baseHeader,
        sequence: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              dateOrStep: { type: Type.STRING },
              detail: { type: Type.STRING },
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
      type: Type.OBJECT,
      properties: {
        ...baseHeader,
        clozeItems: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              sentence: { type: Type.STRING, description: 'Sentence containing ___ for the blank' },
              answers: { type: Type.ARRAY, items: { type: Type.STRING } },
              distractors: { type: Type.ARRAY, items: { type: Type.STRING } },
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
      type: Type.OBJECT,
      properties: {
        ...baseHeader,
        wordItems: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING, description: 'Single word or short term without punctuation' },
              clue: { type: Type.STRING },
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
      type: Type.OBJECT,
      properties: {
        ...baseHeader,
        equations: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              prompt: { type: Type.STRING },
              targetResult: { type: Type.NUMBER },
              availableTiles: { type: Type.ARRAY, items: { type: Type.STRING } },
              solutionExpression: { type: Type.STRING },
            },
            required: ['prompt', 'targetResult', 'availableTiles', 'solutionExpression'],
          },
        },
      },
      required: ['title', 'description', 'equations'],
    };
  }

  return {
    type: Type.OBJECT,
    properties: {
      ...baseHeader,
      speakingPrompts: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            prompt: { type: Type.STRING },
            sampleResponse: { type: Type.STRING },
            keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['prompt', 'sampleResponse'],
        },
      },
    },
    required: ['title', 'description', 'speakingPrompts'],
  };
}
