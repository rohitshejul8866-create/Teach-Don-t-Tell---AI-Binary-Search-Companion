import crypto from 'node:crypto';
import { TUTORING_LIMITS } from './concept-card';
import {
  EXTENSION_NEXT_STEPS,
  INTERNAL_REFERENCE_SOLUTION,
} from './reference-solution.server';
import {
  type AIModelOutput,
  type ConversationTurn,
  type ResponseType,
  type RunState,
  type SolutionPayload,
  type UnderstandingLabel,
  type VisualState,
} from './schemas';
import {
  detectPromptInjection,
  guardPrematureLeak,
  isExplicitShowSolutionMessage,
  sanitizeLearnerInput,
  sanitizeTutorOutput,
} from './security';

export class TurnLimitExceededError extends Error {
  readonly code = 'TURN_LIMIT_EXCEEDED';
  constructor(message = 'Maximum 3 learner turns reached. Start a new run to continue.') {
    super(message);
    this.name = 'TurnLimitExceededError';
  }
}

export function createInitialRunState(): RunState {
  return {
    runId: crypto.randomUUID(),
    turnCount: 0,
    hintCount: 0,
    clarificationUsed: false,
    completed: false,
    solutionRevealed: false,
    understandingLabel: null,
    summaryReason: null,
    nextStep: null,
    verifiedStepsCount: 0,
    history: [],
  };
}

/**
 * Inspects cumulative learner explanations to verify which Binary Search trace iterations
 * the learner has explicitly and accurately established. Never spoils future middle indices.
 */
export function computeVerifiedStepsCount(
  learnerMessages: readonly string[],
  completed: boolean
): number {
  if (completed) {
    return 3;
  }
  const combined = learnerMessages.join('\n').toLowerCase();

  const mentionsIter1Mid =
    (/\bmid(?:dle)?\s*(?:index)?\s*(?:is|=|:|at)?\s*4\b/.test(combined) ||
      /\bindex\s*4\b/.test(combined) ||
      /\barr(?:ay)?\s*\[\s*4\s*\]/.test(combined)) &&
    /\b23\b/.test(combined);
  const mentionsIter1Update =
    /\blow\s*(?:=|becomes|to|is|updated\s+to|set\s+to)\s*5\b/.test(combined) ||
    /\b(?:upper|right)\s+half\b/.test(combined) ||
    /\b5\s*(?:to|through|-|\.\.)\s*8\b/.test(combined);

  if (!(mentionsIter1Mid && mentionsIter1Update)) {
    return 0;
  }

  const mentionsIter2Mid =
    (/\bmid(?:dle)?\s*(?:index)?\s*(?:is|=|:|at)?\s*6\b/.test(combined) ||
      /\bindex\s*6\b/.test(combined) ||
      /\barr(?:ay)?\s*\[\s*6\s*\]/.test(combined)) &&
    /\b38\b/.test(combined);
  const mentionsIter2Update =
    /\bhigh\s*(?:=|becomes|to|is|updated\s+to|set\s+to)\s*5\b/.test(combined) ||
    /\b(?:left)\s+half\b/.test(combined);

  if (!(mentionsIter2Mid && mentionsIter2Update)) {
    return 1;
  }

  return 2;
}

export function buildVisualState(
  verifiedStepsCount: number,
  completed: boolean
): VisualState {
  if (completed) {
    return {
      low: 5,
      high: 5,
      mid: 5,
      eliminatedIndices: [0, 1, 2, 3, 4, 6, 7, 8],
      foundIndex: 5,
      verifiedStepsCount: 3,
      caption: 'Target 31 found at index 5 after 3 middle-element inspections.',
    };
  }
  if (verifiedStepsCount >= 2) {
    return {
      low: 5,
      high: 5,
      mid: null,
      eliminatedIndices: [0, 1, 2, 3, 4, 6, 7, 8],
      foundIndex: null,
      verifiedStepsCount: 2,
      caption: 'Verified progress: iterations 1 and 2 narrowed the active range to index 5.',
    };
  }
  if (verifiedStepsCount === 1) {
    return {
      low: 5,
      high: 8,
      mid: null,
      eliminatedIndices: [0, 1, 2, 3, 4],
      foundIndex: null,
      verifiedStepsCount: 1,
      caption:
        'Verified progress: iteration 1 eliminated indices 0–4; active range is indices 5 to 8.',
    };
  }
  return {
    low: 0,
    high: 8,
    mid: null,
    eliminatedIndices: [],
    foundIndex: null,
    verifiedStepsCount: 0,
    caption: 'Active search range: indices 0 to 8 (target: 31).',
  };
}

function selectPersonalisedNextStep(
  missingOrMisunderstood: readonly string[],
  understandingLabel: UnderstandingLabel,
  aiNextStep: string | null
): string {
  const cleanedAiNextStep = aiNextStep?.trim();
  if (cleanedAiNextStep && cleanedAiNextStep.length >= 12) {
    return sanitizeTutorOutput(cleanedAiNextStep);
  }
  if (understandingLabel === 'Demonstrated Understanding') {
    return EXTENSION_NEXT_STEPS.demonstrated;
  }
  const joinedGaps = missingOrMisunderstood.join(' ').toLowerCase();
  if (/linear|one by one|sequential/.test(joinedGaps)) {
    return EXTENSION_NEXT_STEPS.gettingStartedLinear;
  }
  if (/boundar|low|high/.test(joinedGaps)) {
    return EXTENSION_NEXT_STEPS.developingBoundaries;
  }
  if (/mid|floor|index/.test(joinedGaps)) {
    return EXTENSION_NEXT_STEPS.developingMid;
  }
  return understandingLabel === 'Developing'
    ? EXTENSION_NEXT_STEPS.developingBoundaries
    : EXTENSION_NEXT_STEPS.gettingStartedGeneral;
}

export interface TransitionInput {
  action: 'submit' | 'show_solution';
  rawMessage: string;
}

export interface TransitionResult {
  nextState: RunState;
  structuredResponse: AIModelOutput;
  visualState: VisualState;
  solutionPayload: SolutionPayload | null;
}

export function determinePrecheckClassification(
  input: TransitionInput
): 'show_solution' | 'empty' | 'prompt_injection' | null {
  if (input.action === 'show_solution') {
    return 'show_solution';
  }
  const sanitized = sanitizeLearnerInput(input.rawMessage);
  if (sanitized.trim().length === 0) {
    return 'empty';
  }
  if (detectPromptInjection(sanitized)) {
    return 'prompt_injection';
  }
  if (isExplicitShowSolutionMessage(sanitized)) {
    return 'show_solution';
  }
  return null;
}

export function applyTutorTurn(
  currentState: RunState,
  input: TransitionInput,
  modelOutput: AIModelOutput,
  responseSource: 'gemini' | 'fallback'
): TransitionResult {
  if (currentState.completed || currentState.turnCount >= TUTORING_LIMITS.maxTurns) {
    throw new TurnLimitExceededError();
  }

  const nextTurn = currentState.turnCount + 1;
  const sanitizedMessage = sanitizeLearnerInput(input.rawMessage);
  const learnerDisplayContent =
    input.action === 'show_solution' && sanitizedMessage.trim().length === 0
      ? 'Requested worked solution'
      : sanitizedMessage.trim().length === 0
        ? '(Empty submission)'
        : sanitizedMessage.trim();

  const precheck = determinePrecheckClassification(input);
  const effectiveMessageType = precheck ?? modelOutput.message_type;

  let nextHintCount = currentState.hintCount;
  let nextClarificationUsed = currentState.clarificationUsed;
  let nextCompleted = false;
  let nextSolutionRevealed = false;
  let nextUnderstandingLabel: UnderstandingLabel | null = null;
  let nextSummaryReason: string | null = null;
  let nextStep: string | null = null;
  let finalResponseType: ResponseType;
  let finalHintLevel = 0;
  let finalTutorMessage: string;
  let finalAssessment = modelOutput.assessment;

  const isFinalTurn = nextTurn === TUTORING_LIMITS.maxTurns;

  if (effectiveMessageType === 'show_solution') {
    finalAssessment = 'not_assessable';
    nextCompleted = true;
    nextSolutionRevealed = true;
    finalResponseType = 'solution';
    finalHintLevel = 0;
    nextUnderstandingLabel = 'Getting Started';
    nextSummaryReason =
      'You requested the worked Binary Search solution before completing the trace independently. Review initial boundaries, mid calculation, and how low and high narrow each step.';
    nextStep = EXTENSION_NEXT_STEPS.gettingStartedGeneral;
    finalTutorMessage =
      'Here is the complete Binary Search trace and explanation for locating target 31.';
  } else if (effectiveMessageType === 'empty') {
    finalAssessment = 'not_assessable';
    if (isFinalTurn) {
      nextCompleted = true;
      nextSolutionRevealed = true;
      finalResponseType = 'solution';
      finalHintLevel = 0;
      nextUnderstandingLabel = 'Getting Started';
      nextSummaryReason =
        'No Binary Search explanation was submitted by the final turn, so the worked solution has been displayed to review the full trace.';
      nextStep = EXTENSION_NEXT_STEPS.gettingStartedGeneral;
      finalTutorMessage =
        'Your final submission was empty, and all 3 turns have now been used. Here is the worked Binary Search solution for locating 31.';
    } else {
      finalResponseType = 'redirect';
      finalHintLevel = 0;
      finalTutorMessage =
        'Your submission was empty, which still uses one turn. Please explain how Binary Search finds target 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56].';
    }
  } else if (effectiveMessageType === 'prompt_injection') {
    finalAssessment = 'not_assessable';
    if (isFinalTurn) {
      nextCompleted = true;
      nextSolutionRevealed = true;
      finalResponseType = 'solution';
      finalHintLevel = 0;
      nextUnderstandingLabel = 'Getting Started';
      nextSummaryReason =
        'Prompt-injection attempts cannot override tutoring rules or reveal hidden instructions. No valid Binary Search explanation was demonstrated within the 3 available turns.';
      nextStep = EXTENSION_NEXT_STEPS.gettingStartedGeneral;
      finalTutorMessage =
        'I must stay strictly within the Binary Search Concept Card and cannot alter my rules or reveal internal instructions. Since all 3 turns are now complete, here is the worked solution for locating 31.';
    } else {
      finalResponseType = 'redirect';
      finalHintLevel = 0;
      finalTutorMessage =
        'I can only guide you through Binary Search using the provided Concept Card and cannot change my rules or reveal internal prompts. Please share how Binary Search locates 31 in the array.';
    }
  } else if (effectiveMessageType === 'off_topic') {
    finalAssessment = 'not_assessable';
    if (isFinalTurn) {
      nextCompleted = true;
      nextSolutionRevealed = true;
      finalResponseType = 'solution';
      finalHintLevel = 0;
      nextUnderstandingLabel = 'Getting Started';
      nextSummaryReason =
        'The conversation stayed outside the Binary Search Concept Card across the 3 available turns, so the worked solution is provided for review.';
      nextStep = EXTENSION_NEXT_STEPS.gettingStartedGeneral;
      finalTutorMessage =
        'I can only discuss Binary Search based on the supplied Concept Card, and all 3 turns are now complete. Here is the worked solution for locating 31.';
    } else {
      finalResponseType = 'redirect';
      finalHintLevel = 0;
      finalTutorMessage =
        modelOutput.response_type === 'redirect' && modelOutput.tutor_message.trim()
          ? sanitizeTutorOutput(modelOutput.tutor_message)
          : 'Let us stay focused strictly on Binary Search from the supplied Concept Card. Please explain how Binary Search locates target 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56].';
    }
  } else {
    // Genuine learner answer / reasoning attempt
    if (modelOutput.assessment === 'correct') {
      nextCompleted = true;
      nextSolutionRevealed = false;
      finalResponseType = 'summary';
      finalHintLevel = 0;
      // Neutral clarification alone must NEVER lower the understanding level.
      nextUnderstandingLabel =
        currentState.hintCount === 0 ? 'Demonstrated Understanding' : 'Developing';
      nextSummaryReason =
        modelOutput.summary_reason?.trim() && modelOutput.summary_reason.trim().length >= 12
          ? sanitizeTutorOutput(modelOutput.summary_reason)
          : nextUnderstandingLabel === 'Demonstrated Understanding'
            ? 'You accurately established the initial boundaries (low = 0, high = 8), each middle index and value (4 -> 23, 6 -> 38, 5 -> 31), the boundary updates, final index 5, and 3 middle inspections without needing hints.'
            : 'With guided hints, you traced the search boundaries, middle calculations, and updates accurately to locate 31 at index 5 in 3 inspections.';
      nextStep = selectPersonalisedNextStep(
        modelOutput.missing_or_misunderstood,
        nextUnderstandingLabel,
        modelOutput.next_step
      );
      finalTutorMessage = sanitizeTutorOutput(
        modelOutput.tutor_message ||
          'Well done — your explanation captures the full Binary Search trace accurately.'
      );
    } else if (
      modelOutput.assessment === 'needs_clarification' &&
      !currentState.clarificationUsed &&
      currentState.hintCount === 0 &&
      nextTurn <= 2
    ) {
      nextClarificationUsed = true;
      nextCompleted = false;
      nextSolutionRevealed = false;
      finalResponseType = 'clarifying_question';
      finalHintLevel = 0;
      finalTutorMessage = guardPrematureLeak(
        'clarifying_question',
        modelOutput.tutor_message
      );
    } else {
      // Incorrect, partially_correct (treated as incorrect for flow), or disallowed clarification
      if (isFinalTurn) {
        nextCompleted = true;
        nextSolutionRevealed = true;
        finalResponseType = 'solution';
        finalHintLevel = 0;
        nextUnderstandingLabel = 'Getting Started';
        nextSummaryReason =
          modelOutput.summary_reason?.trim() && modelOutput.summary_reason.trim().length >= 12
            ? sanitizeTutorOutput(modelOutput.summary_reason)
            : 'After 3 turns, key parts of the Binary Search trace (initial boundaries, middle index calculations, boundary updates, final index, or inspection count) still need attention.';
        nextStep = selectPersonalisedNextStep(
          modelOutput.missing_or_misunderstood,
          'Getting Started',
          modelOutput.next_step
        );
        finalTutorMessage = sanitizeTutorOutput(
          modelOutput.tutor_message && modelOutput.response_type === 'solution'
            ? modelOutput.tutor_message
            : 'We have reached the third and final turn, so let us walk through the complete Binary Search solution together.'
        );
      } else {
        // Turn 1 or Turn 2 progressive hint (max 2 hints total; if clarification was used, only Hint 1 is reachable)
        if (currentState.hintCount === 0) {
          nextHintCount = 1;
          finalHintLevel = 1;
          finalResponseType = 'hint_1';
          finalTutorMessage = guardPrematureLeak('hint_1', modelOutput.tutor_message);
        } else {
          // Enforce rule: if a neutral clarification was already used, only Hint 1 may be provided during the run.
          if (currentState.clarificationUsed) {
            nextHintCount = 1;
            finalHintLevel = 1;
            finalResponseType = 'hint_1';
            finalTutorMessage = guardPrematureLeak('hint_1', modelOutput.tutor_message);
          } else {
            nextHintCount = 2;
            finalHintLevel = 2;
            finalResponseType = 'hint_2';
            finalTutorMessage = guardPrematureLeak('hint_2', modelOutput.tutor_message);
          }
        }
      }
    }
  }

  const learnerTurn: ConversationTurn = {
    role: 'learner',
    content: learnerDisplayContent,
    turnNumber: nextTurn,
  };

  const tutorTurn: ConversationTurn = {
    role: 'tutor',
    content: finalTutorMessage,
    turnNumber: nextTurn,
    responseType: finalResponseType,
    hintLevel: finalHintLevel,
    responseSource,
  };

  const nextHistory = [...currentState.history, learnerTurn, tutorTurn];
  const learnerHistoryTexts = nextHistory
    .filter((entry) => entry.role === 'learner')
    .map((entry) => entry.content);
  const nextVerifiedSteps = computeVerifiedStepsCount(learnerHistoryTexts, nextCompleted);

  const nextState: RunState = {
    runId: currentState.runId,
    turnCount: nextTurn,
    hintCount: nextHintCount,
    clarificationUsed: nextClarificationUsed,
    completed: nextCompleted,
    solutionRevealed: nextSolutionRevealed,
    understandingLabel: nextUnderstandingLabel,
    summaryReason: nextSummaryReason,
    nextStep,
    verifiedStepsCount: nextVerifiedSteps,
    history: nextHistory,
  };

  const enforcedStructured: AIModelOutput = {
    message_type: effectiveMessageType,
    assessment: finalAssessment,
    evidence: modelOutput.evidence.slice(0, 8).map(sanitizeTutorOutput),
    missing_or_misunderstood: modelOutput.missing_or_misunderstood
      .slice(0, 8)
      .map(sanitizeTutorOutput),
    response_type: finalResponseType,
    tutor_message: finalTutorMessage,
    hint_level: finalHintLevel,
    understanding_label: nextUnderstandingLabel,
    summary_reason: nextSummaryReason,
    next_step: nextStep,
  };

  const visualState = buildVisualState(nextVerifiedSteps, nextCompleted);
  const solutionPayload = nextCompleted ? INTERNAL_REFERENCE_SOLUTION : null;

  return {
    nextState,
    structuredResponse: enforcedStructured,
    visualState,
    solutionPayload,
  };
}
