import { z } from 'zod';
import { TUTORING_LIMITS } from './concept-card';

export const MessageTypeSchema = z.enum([
  'answer',
  'show_solution',
  'off_topic',
  'empty',
  'prompt_injection',
]);

export type MessageType = z.infer<typeof MessageTypeSchema>;

export const AssessmentSchema = z.enum([
  'correct',
  'partially_correct',
  'incorrect',
  'needs_clarification',
  'not_assessable',
]);

export type Assessment = z.infer<typeof AssessmentSchema>;

export const ResponseTypeSchema = z.enum([
  'clarifying_question',
  'hint_1',
  'hint_2',
  'solution',
  'redirect',
  'summary',
]);

export type ResponseType = z.infer<typeof ResponseTypeSchema>;

export const UnderstandingLabelSchema = z.enum([
  'Demonstrated Understanding',
  'Developing',
  'Getting Started',
]);

export type UnderstandingLabel = z.infer<typeof UnderstandingLabelSchema>;

/**
 * Exact structured schema required from the Generative AI model.
 */
export const AIModelOutputSchema = z.object({
  message_type: MessageTypeSchema,
  assessment: AssessmentSchema,
  evidence: z.array(z.string().max(400)).max(12),
  missing_or_misunderstood: z.array(z.string().max(400)).max(12),
  response_type: ResponseTypeSchema,
  tutor_message: z.string().min(1).max(2500),
  hint_level: z.number().int().min(0).max(2),
  understanding_label: UnderstandingLabelSchema.nullable(),
  summary_reason: z.string().max(1000).nullable(),
  next_step: z.string().max(500).nullable(),
});

export type AIModelOutput = z.infer<typeof AIModelOutputSchema>;

export const TraceRowSchema = z.object({
  iteration: z.number().int().positive(),
  low: z.number().int().min(0).max(8),
  high: z.number().int().min(0).max(8),
  mid: z.number().int().min(0).max(8),
  arrayMid: z.number().int(),
  decision: z.string(),
});

export type TraceRow = z.infer<typeof TraceRowSchema>;

export const SolutionPayloadSchema = z.object({
  trace: z.array(TraceRowSchema),
  finalResult: z.object({
    target: z.number().int(),
    index: z.number().int(),
    middleElementsInspected: z.number().int(),
    searchSuccessful: z.boolean(),
    midSequence: z.array(z.number().int()),
  }),
  explanation: z.string(),
});

export type SolutionPayload = z.infer<typeof SolutionPayloadSchema>;

/**
 * Array visual state derived strictly from verified learner progress or permitted reveal.
 * Never reveals future middle indices or unverified target position.
 */
export const VisualStateSchema = z.object({
  low: z.number().int().min(0).max(8),
  high: z.number().int().min(0).max(8),
  mid: z.number().int().min(0).max(8).nullable(),
  eliminatedIndices: z.array(z.number().int().min(0).max(8)),
  foundIndex: z.number().int().min(0).max(8).nullable(),
  verifiedStepsCount: z.number().int().min(0).max(3),
  caption: z.string(),
});

export type VisualState = z.infer<typeof VisualStateSchema>;

export const ConversationTurnSchema = z.object({
  role: z.enum(['learner', 'tutor']),
  content: z.string(),
  turnNumber: z.number().int().min(1).max(3),
  responseType: ResponseTypeSchema.optional(),
  hintLevel: z.number().int().min(0).max(2).optional(),
  responseSource: z.enum(['gemini', 'fallback']).optional(),
});

export type ConversationTurn = z.infer<typeof ConversationTurnSchema>;

export const RunStateSchema = z.object({
  runId: z.string().min(8).max(128),
  turnCount: z.number().int().min(0).max(TUTORING_LIMITS.maxTurns),
  hintCount: z.number().int().min(0).max(TUTORING_LIMITS.maxHints),
  clarificationUsed: z.boolean(),
  completed: z.boolean(),
  solutionRevealed: z.boolean(),
  understandingLabel: UnderstandingLabelSchema.nullable(),
  summaryReason: z.string().nullable(),
  nextStep: z.string().nullable(),
  verifiedStepsCount: z.number().int().min(0).max(3),
  history: z.array(ConversationTurnSchema).max(6),
});

export type RunState = z.infer<typeof RunStateSchema>;

export const TutorRequestSchema = z.object({
  action: z.enum(['submit', 'show_solution']),
  message: z.string().max(TUTORING_LIMITS.maxInputLength).default(''),
  stateToken: z.string().min(10).max(20000).optional(),
});

export type TutorRequest = z.infer<typeof TutorRequestSchema>;

export const TutorApiResponseSchema = z.object({
  runState: RunStateSchema,
  stateToken: z.string(),
  structuredResponse: AIModelOutputSchema,
  visualState: VisualStateSchema,
  solutionPayload: SolutionPayloadSchema.nullable(),
  responseSource: z.enum(['gemini', 'fallback']),
  fallbackNotice: z.string().nullable(),
});

export type TutorApiResponse = z.infer<typeof TutorApiResponseSchema>;
