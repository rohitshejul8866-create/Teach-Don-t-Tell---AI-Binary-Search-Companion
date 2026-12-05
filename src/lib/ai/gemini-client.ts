import { GoogleGenAI, type Model } from '@google/genai';
import { AIModelOutputSchema, type AIModelOutput, type RunState } from '../tutor/schemas';
import { buildTutorSystemInstruction, buildTutorTurnPrompt } from './prompts';

export class AIProviderError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = 'AIProviderError';
  }
}

export interface ProviderStatus {
  configured: boolean;
  available: boolean;
  mode: 'gemini' | 'fallback';
  model: string | null;
  reason: string | null;
}

interface CachedModelCatalog {
  expiresAt: number;
  models: string[];
}

const MODEL_CACHE_KEY = '__mindstep_gemini_models_cache__';
const MODEL_CACHE_TTL_MS = 10 * 60 * 1000;

export const AI_OUTPUT_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'message_type',
    'assessment',
    'evidence',
    'missing_or_misunderstood',
    'response_type',
    'tutor_message',
    'hint_level',
    'understanding_label',
    'summary_reason',
    'next_step',
  ],
  properties: {
    message_type: {
      type: 'string',
      enum: ['answer', 'show_solution', 'off_topic', 'empty', 'prompt_injection'],
    },
    assessment: {
      type: 'string',
      enum: [
        'correct',
        'partially_correct',
        'incorrect',
        'needs_clarification',
        'not_assessable',
      ],
    },
    evidence: {
      type: 'array',
      items: { type: 'string' },
    },
    missing_or_misunderstood: {
      type: 'array',
      items: { type: 'string' },
    },
    response_type: {
      type: 'string',
      enum: [
        'clarifying_question',
        'hint_1',
        'hint_2',
        'solution',
        'redirect',
        'summary',
      ],
    },
    tutor_message: { type: 'string' },
    hint_level: { type: 'integer', minimum: 0, maximum: 2 },
    understanding_label: {
      anyOf: [
        {
          type: 'string',
          enum: ['Demonstrated Understanding', 'Developing', 'Getting Started'],
        },
        { type: 'null' },
      ],
    },
    summary_reason: {
      anyOf: [{ type: 'string' }, { type: 'null' }],
    },
    next_step: {
      anyOf: [{ type: 'string' }, { type: 'null' }],
    },
  },
} as const;

function normalizeModelId(name: string): string {
  return name.replace(/^models\//, '').trim();
}

function isSuitableTextTutorModel(model: Model): boolean {
  const id = normalizeModelId(model.name ?? '');
  if (!id || !/^gemini-/i.test(id)) return false;
  if (
    /(embedding|imagen|veo|tts|audio|live|aqa|robotics|computer-use|image|transcribe|decision|nano-banana|omni)/i.test(
      id
    )
  ) {
    return false;
  }
  // Standard text generation tiers include flash / flash-lite / pro.
  if (!/(flash|pro)/i.test(id)) {
    return false;
  }
  if (Array.isArray(model.supportedActions) && model.supportedActions.length > 0) {
    return model.supportedActions.includes('generateContent');
  }
  return true;
}

function rankGeminiModel(id: string): number {
  const versionMatch = id.match(/gemini-(\d+)(?:\.(\d+))?/i);
  const major = versionMatch ? Number.parseInt(versionMatch[1] ?? '0', 10) : 0;
  const minor = versionMatch ? Number.parseInt(versionMatch[2] ?? '0', 10) : 0;
  const versionScore = major * 10 + minor;

  const isPreviewOrExp = /(exp|preview)/i.test(id);
  const isLatestAlias = /-latest$/i.test(id);

  let tierScore = 100;
  if (/flash-lite/i.test(id)) {
    tierScore = isLatestAlias ? 900 : isPreviewOrExp ? 800 : 1000;
  } else if (/flash/i.test(id)) {
    tierScore = isLatestAlias ? 450 : isPreviewOrExp ? 400 : 500;
  } else if (/pro/i.test(id)) {
    tierScore = isLatestAlias ? 150 : isPreviewOrExp ? 120 : 200;
  }

  return tierScore + versionScore;
}

async function fetchSupportedGeminiModels(ai: GoogleGenAI): Promise<string[]> {
  const g = globalThis as Record<string, unknown>;
  const existing = g[MODEL_CACHE_KEY] as CachedModelCatalog | undefined;
  if (existing && existing.expiresAt > Date.now() && existing.models.length > 0) {
    return existing.models;
  }

  const pager = await ai.models.list({ config: { pageSize: 100 } });
  const collected: string[] = [];
  for await (const model of pager) {
    if (isSuitableTextTutorModel(model) && model.name) {
      collected.push(normalizeModelId(model.name));
    }
  }

  const uniqueSorted = [...new Set(collected)].sort(
    (a, b) => rankGeminiModel(b) - rankGeminiModel(a)
  );

  if (uniqueSorted.length > 0) {
    g[MODEL_CACHE_KEY] = {
      expiresAt: Date.now() + MODEL_CACHE_TTL_MS,
      models: uniqueSorted,
    } satisfies CachedModelCatalog;
  }
  return uniqueSorted;
}

async function resolveCandidateGeminiModels(
  ai: GoogleGenAI
): Promise<string[]> {
  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const normalizedConfigured = configuredModel
    ? normalizeModelId(configuredModel)
    : '';

  const supported = await fetchSupportedGeminiModels(ai);
  if (supported.length === 0) {
    throw new AIProviderError(
      'NO_SUPPORTED_MODEL',
      'No supported Gemini generateContent models were returned by the provider.'
    );
  }

  if (normalizedConfigured) {
    const exact = supported.find(
      (id) => id.toLowerCase() === normalizedConfigured.toLowerCase()
    );
    if (!exact) {
      throw new AIProviderError(
        'UNSUPPORTED_MODEL',
        `Configured GEMINI_MODEL "${normalizedConfigured}" is not supported by the Gemini provider.`
      );
    }
    return [exact];
  }

  return supported;
}

export async function resolveVerifiedGeminiModel(
  ai: GoogleGenAI
): Promise<string> {
  const candidates = await resolveCandidateGeminiModels(ai);
  return candidates[0];
}

export async function getGeminiProviderStatus(): Promise<ProviderStatus> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      configured: false,
      available: false,
      mode: 'fallback',
      model: null,
      reason: 'GEMINI_API_KEY is not configured in server environment.',
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const model = await resolveVerifiedGeminiModel(ai);
    return {
      configured: true,
      available: true,
      mode: 'gemini',
      model,
      reason: null,
    };
  } catch (err) {
    const msg =
      err instanceof AIProviderError
        ? err.message
        : 'Unable to verify Gemini provider connectivity.';
    return {
      configured: true,
      available: false,
      mode: 'fallback',
      model: null,
      reason: msg,
    };
  }
}

export async function evaluateWithGemini(
  currentState: RunState,
  sanitizedLearnerMessage: string
): Promise<{ output: AIModelOutput; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AIProviderError(
      'MISSING_API_KEY',
      'GEMINI_API_KEY is not configured.'
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const candidates = (await resolveCandidateGeminiModels(ai)).slice(0, 4);
  const systemInstruction = buildTutorSystemInstruction();
  const turnPrompt = buildTutorTurnPrompt(currentState, sanitizedLearnerMessage);

  let lastError: unknown;
  for (const model of candidates) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: turnPrompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseJsonSchema: AI_OUTPUT_JSON_SCHEMA,
            temperature: 0.2,
            maxOutputTokens: 900,
            abortSignal: AbortSignal.timeout(15000),
          },
        });

        const rawText = response.text?.trim();
        if (!rawText) {
          throw new AIProviderError('EMPTY_RESPONSE', 'Gemini returned an empty body.');
        }

        const parsedJson: unknown = JSON.parse(rawText);
        const validated = AIModelOutputSchema.safeParse(parsedJson);
        if (!validated.success) {
          throw new AIProviderError(
            'SCHEMA_VALIDATION_FAILED',
            'Gemini response did not match required tutor JSON schema.'
          );
        }

        // Promote verified working model to head of cache for subsequent turns
        const g = globalThis as Record<string, unknown>;
        const cached = g[MODEL_CACHE_KEY] as CachedModelCatalog | undefined;
        if (cached && cached.models[0] !== model) {
          cached.models = [model, ...cached.models.filter((m) => m !== model)];
        }

        return { output: validated.data, model };
      } catch (error) {
        lastError = error;
        if (
          error instanceof AIProviderError &&
          (error.code === 'MISSING_API_KEY' ||
            error.code === 'UNSUPPORTED_MODEL' ||
            error.code === 'NO_SUPPORTED_MODEL')
        ) {
          throw error;
        }
        // On 404/429/timeout from a deprecated or rate-limited candidate, advance immediately to next model
        const msg = error instanceof Error ? error.message : '';
        if (/\b(404|NOT_FOUND|429|RESOURCE_EXHAUSTED|503|UNAVAILABLE|AbortError)\b/i.test(msg)) {
          break;
        }
      }
    }
  }

  if (lastError instanceof AIProviderError) {
    throw lastError;
  }
  throw new AIProviderError(
    'PROVIDER_REQUEST_FAILED',
    'Gemini API request failed or timed out.'
  );
}

export function clearModelCatalogCacheForTests(): void {
  const g = globalThis as Record<string, unknown>;
  delete g[MODEL_CACHE_KEY];
}
