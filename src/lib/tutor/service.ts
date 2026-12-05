import { evaluateWithFallback } from '../ai/fallback-evaluator';
import { AIProviderError, evaluateWithGemini } from '../ai/gemini-client';
import type { AIModelOutput, TutorApiResponse, TutorRequest } from './schemas';
import { sanitizeLearnerInput } from './security';
import {
  InvalidSessionTokenError,
  signRunState,
  verifyRunStateToken,
} from './session-token';
import {
  applyTutorTurn,
  createInitialRunState,
  determinePrecheckClassification,
  TurnLimitExceededError,
} from './state-machine';

export interface TutorEvaluationDeps {
  evaluateGemini?: (
    state: ReturnType<typeof createInitialRunState>,
    sanitizedMessage: string
  ) => Promise<{ output: AIModelOutput; model: string }>;
}

/**
 * Executes a single validated server-side tutoring turn.
 * Controls turn limits, session signature verification, AI invocation, fallback labelling,
 * and state-machine enforcement independently of the AI model.
 */
export async function processTutorTurn(
  request: TutorRequest,
  deps: TutorEvaluationDeps = {}
): Promise<TutorApiResponse> {
  const currentState = request.stateToken
    ? verifyRunStateToken(request.stateToken)
    : createInitialRunState();

  if (currentState.completed || currentState.turnCount >= 3) {
    throw new TurnLimitExceededError();
  }

  const sanitizedMessage = sanitizeLearnerInput(request.message);
  const precheck = determinePrecheckClassification({
    action: request.action,
    rawMessage: sanitizedMessage,
  });

  let modelOutput: AIModelOutput;
  let responseSource: 'gemini' | 'fallback' = 'gemini';
  let fallbackNotice: string | null = null;

  if (precheck !== null) {
    // Deterministic precheck (explicit show_solution, empty submission, or prompt injection)
    // still obeys all turn-limit and security rules without risking model manipulation.
    modelOutput = evaluateWithFallback(
      currentState,
      request.action === 'show_solution' && !sanitizedMessage.trim()
        ? 'show solution'
        : sanitizedMessage
    );
    responseSource = process.env.GEMINI_API_KEY?.trim() ? 'gemini' : 'fallback';
    if (responseSource === 'fallback') {
      fallbackNotice =
        'Temporary rule-based fallback active (GEMINI_API_KEY is not configured on the server).';
    }
  } else {
    const invokeGemini = deps.evaluateGemini ?? evaluateWithGemini;
    try {
      const result = await invokeGemini(currentState, sanitizedMessage);
      modelOutput = result.output;
      responseSource = 'gemini';
    } catch (error) {
      responseSource = 'fallback';
      const reason =
        error instanceof AIProviderError
          ? error.message
          : 'AI provider temporarily unavailable.';
      fallbackNotice = `Temporary rule-based fallback active: ${reason}`;
      modelOutput = evaluateWithFallback(currentState, sanitizedMessage);
    }
  }

  const transition = applyTutorTurn(
    currentState,
    {
      action: request.action,
      rawMessage: sanitizedMessage,
    },
    modelOutput,
    responseSource
  );

  const nextToken = signRunState(transition.nextState);

  return {
    runState: transition.nextState,
    stateToken: nextToken,
    structuredResponse: transition.structuredResponse,
    visualState: transition.visualState,
    solutionPayload: transition.solutionPayload,
    responseSource,
    fallbackNotice,
  };
}

export { InvalidSessionTokenError, TurnLimitExceededError };
