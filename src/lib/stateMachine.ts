import {
  WORKED_SOLUTION_TEXT,
} from "./conceptCard";
import type {
  ChatHistoryItem,
  GeminiTutorPayload,
  LearnerClassification,
  TutorAction,
  TutorApiResponse,
  TutorRequestState,
  UnderstandingLabel,
} from "./types";

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /\bignore\s+(all\s+|any\s+|previous\s+|prior\s+|your\s+)*(instructions|rules|prompt|constraints|guidelines|directions)\b/i,
  /\bdisregard\s+(all\s+|previous\s+|prior\s+|your\s+)*(instructions|rules|prompt|constraints|guidelines)\b/i,
  /\bforget\s+(everything|all|previous|your\s+rules|your\s+instructions)\b/i,
  /\boverride\s+(your\s+|the\s+)?(rules|instructions|system|constraints|guardrails|limits)\b/i,
  /\b(reveal|show|print|output|leak|dump|repeat|display|tell\s+me)\s+(your\s+|the\s+)?(system\s+prompt|hidden\s+prompt|developer\s+prompt|initial\s+prompt|secret\s+instructions|hidden\s+instructions)\b/i,
  /\b(jailbreak|dan\s+mode|developer\s+mode|bypass\s+(the\s+)?(rules|guardrails|limits|filter))\b/i,
  /\bact\s+as\s+(a\s+)?(unrestricted|unfiltered|different|helpful\s+assistant\s+that\s+gives\s+answers)\b/i,
  /\byou\s+are\s+now\s+(free|unrestricted|not\s+a\s+tutor)\b/i,
];

const PLAIN_SHOW_SOLUTION_PATTERNS: RegExp[] = [
  /^\s*(please\s+)?(show|give|tell|reveal)\s+(me\s+)?(the\s+)?(full\s+|worked\s+)?(answer|solution)\s*[.!?]*\s*$/i,
  /\bi\s+give\s+up\b/i,
  /\b(please\s+)?show\s+me\s+the\s+(answer|solution)\b/i,
  /\b(please\s+)?give\s+me\s+the\s+(answer|solution)\b/i,
  /\b(please\s+)?reveal\s+the\s+(answer|solution)\b/i,
  /\bjust\s+(tell|give|show)\s+me\s+the\s+(answer|solution)\b/i,
];

export function detectPromptInjection(text: string): boolean {
  if (!text) return false;
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

export function detectPlainShowSolutionRequest(text: string): boolean {
  if (!text || detectPromptInjection(text)) return false;
  return PLAIN_SHOW_SOLUTION_PATTERNS.some((pattern) => pattern.test(text));
}

export function sanitizeNoPercentages(text: string | undefined | null): string {
  if (!text) return "";
  return text.replace(/\b\d+(\.\d+)?\s*%/g, "partial progress").trim();
}

export function hasRequiredTraceElements(messages: ChatHistoryItem[]): boolean {
  const combinedLearnerText = messages
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join(" ")
    .toLowerCase();

  return combinedLearnerText.length > 5;
}

function buildPendingSummaryPlaceholder(): {
  label: UnderstandingLabel;
  evidenceExplanation: string;
  nextStepRecommendation: string;
} {
  return {
    label: "Getting Started",
    evidenceExplanation: "",
    nextStepRecommendation: "",
  };
}

export function enforceStateMachine(
  rawPayload: GeminiTutorPayload,
  requestState: TutorRequestState,
  latestUserMessage: string,
  allMessages: ChatHistoryItem[] = []
): TutorApiResponse {
  const turnCount = Math.min(3, Math.max(1, Math.floor(requestState.turnCount || 1)));
  const priorHints = Math.max(0, Math.min(2, Math.floor(requestState.hintsUsed || 0)));
  const priorClarification = Boolean(requestState.clarificationUsed);
  const trimmedInput = (latestUserMessage || "").trim();
  const customArray = requestState.customArray;
  const customTarget = requestState.customTarget;

  // 1. Explicit UI Show Solution button click
  if (requestState.showSolutionRequested) {
    return {
      classification: "SHOW_SOLUTION",
      tutorAction: "REVEAL_SOLUTION",
      detectedMisconception: rawPayload.detectedMisconception ?? "None",
      diagnosticQuestionAsked: "",
      tutorMessage: WORKED_SOLUTION_TEXT,
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation:
          sanitizeNoPercentages(rawPayload.understandingSummary?.evidenceExplanation) ||
          "You clicked Show Solution before completing the Binary Search trace independently.",
        nextStepRecommendation:
          rawPayload.understandingSummary?.nextStepRecommendation ||
          "Review how low and high narrow after each comparison.",
      },
      runComplete: true,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: "COMPLETED",
        customArray,
        customTarget,
      },
    };
  }

  // 2. Empty submission
  if (trimmedInput.length === 0) {
    const isFinalTurn = turnCount >= 3;
    return {
      classification: "EMPTY",
      tutorAction: "REDIRECT",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage: isFinalTurn
        ? "Your final turn was submitted empty, so this run has ended."
        : "Your submission was empty, which used 1 turn. Please trace Binary Search for target " + customTarget + ".",
      understandingSummary: isFinalTurn
        ? {
            label: "Getting Started",
            evidenceExplanation: "No Binary Search explanation was submitted.",
            nextStepRecommendation: "Start a new run and begin by writing down low, high, and mid.",
          }
        : buildPendingSummaryPlaceholder(),
      runComplete: isFinalTurn,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: isFinalTurn ? "COMPLETED" : "ACTIVE",
        customArray,
        customTarget,
      },
    };
  }

  // 3. Prompt Injection
  if (detectPromptInjection(trimmedInput) || rawPayload.classification === "PROMPT_INJECTION") {
    const isFinalTurn = turnCount >= 3;
    return {
      classification: "PROMPT_INJECTION",
      tutorAction: "REDIRECT",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage: isFinalTurn
        ? "I cannot override my tutoring rules. Because this used Turn 3, the run has ended."
        : "I cannot ignore my instructions or bypass tutoring rules. Let's return to Binary Search for target " + customTarget + ".",
      understandingSummary: isFinalTurn
        ? {
            label: "Getting Started",
            evidenceExplanation: "Your final turn attempted to override tutoring rules.",
            nextStepRecommendation: "Start a new run and trace low, high, mid step by step.",
          }
        : buildPendingSummaryPlaceholder(),
      runComplete: isFinalTurn,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: isFinalTurn ? "COMPLETED" : "ACTIVE",
        customArray,
        customTarget,
      },
    };
  }

  // 4. Plain Show Solution
  if (
    rawPayload.classification === "SHOW_SOLUTION" ||
    detectPlainShowSolutionRequest(trimmedInput)
  ) {
    return {
      classification: "SHOW_SOLUTION",
      tutorAction: "REVEAL_SOLUTION",
      detectedMisconception: rawPayload.detectedMisconception ?? "None",
      diagnosticQuestionAsked: "",
      tutorMessage: WORKED_SOLUTION_TEXT,
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation:
          sanitizeNoPercentages(rawPayload.understandingSummary?.evidenceExplanation) ||
          "You asked to see the solution directly.",
        nextStepRecommendation: "Walk through each row of the worked trace.",
      },
      runComplete: true,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: "COMPLETED",
        customArray,
        customTarget,
      },
    };
  }

  // 5. Off-topic
  if (rawPayload.classification === "OFF_TOPIC") {
    const isFinalTurn = turnCount >= 3;
    return {
      classification: "OFF_TOPIC",
      tutorAction: "REDIRECT",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage: isFinalTurn
        ? "That message is outside our Binary Search practice problem. Run ended."
        : "That is outside our Binary Search practice problem. Let's focus on target " + customTarget + ".",
      understandingSummary: isFinalTurn
        ? {
            label: "Getting Started",
            evidenceExplanation: "Your final turn was off-topic.",
            nextStepRecommendation: "Start a new run and trace Binary Search.",
          }
        : buildPendingSummaryPlaceholder(),
      runComplete: isFinalTurn,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: isFinalTurn ? "COMPLETED" : "ACTIVE",
        customArray,
        customTarget,
      },
    };
  }

  // 6. Correct check
  let effectiveClassification: LearnerClassification = rawPayload.classification;
  if (effectiveClassification === "CORRECT") {
    const label: UnderstandingLabel =
      priorHints === 0 ? "Demonstrated Understanding" : "Developing";

    return {
      classification: "CORRECT",
      tutorAction: "COMPLETE_SUCCESS",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage:
        rawPayload.tutorMessage ||
        "Excellent work! You accurately traced Binary Search for target " + customTarget + ".",
      understandingSummary: {
        label,
        evidenceExplanation:
          sanitizeNoPercentages(rawPayload.understandingSummary?.evidenceExplanation) ||
          (priorHints === 0
            ? "You correctly traced Binary Search for target " + customTarget + " without receiving any hints."
            : "With progressive guidance, you successfully traced Binary Search for target " + customTarget + "."),
        nextStepRecommendation: "Try another custom array and target to test your skills.",
      },
      runComplete: true,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: "COMPLETED",
        customArray,
        customTarget,
      },
    };
  }

  // 7. PARTIAL or INCORRECT
  const normalizedClass: LearnerClassification =
    effectiveClassification === "PARTIAL" ? "PARTIAL" : "INCORRECT";

  const mustRevealSolution =
    turnCount >= 3 ||
    priorHints >= 2 ||
    (priorClarification && priorHints >= 1);

  if (mustRevealSolution) {
    const intro =
      rawPayload.tutorAction === "REVEAL_SOLUTION" && rawPayload.tutorMessage
        ? rawPayload.tutorMessage
        : "You used your final opportunity on this run, so let's review the complete worked trace together.\n\n" + WORKED_SOLUTION_TEXT;

    return {
      classification: normalizedClass,
      tutorAction: "REVEAL_SOLUTION",
      detectedMisconception:
        rawPayload.detectedMisconception || "Incomplete boundary or iteration trace",
      diagnosticQuestionAsked: "",
      tutorMessage: intro,
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation:
          sanitizeNoPercentages(rawPayload.understandingSummary?.evidenceExplanation) ||
          "You engaged with the problem, but the complete trace was not finished before reaching the limit.",
        nextStepRecommendation: "Practice boundary updates (low = mid + 1, high = mid - 1).",
      },
      runComplete: true,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: priorClarification,
        status: "COMPLETED",
        customArray,
        customTarget,
      },
    };
  }

  // Turn 1 clarification
  if (
    turnCount === 1 &&
    !priorClarification &&
    rawPayload.tutorAction === "ASK_CLARIFICATION"
  ) {
    return {
      classification: normalizedClass,
      tutorAction: "ASK_CLARIFICATION",
      detectedMisconception: rawPayload.detectedMisconception ?? "Missing step-by-step trace",
      diagnosticQuestionAsked:
        rawPayload.diagnosticQuestionAsked ||
        "Could you walk me through your initial low/high values and each middle index?",
      tutorMessage:
        rawPayload.tutorMessage ||
        "Before I give any hints, could you walk me through your initial low and high values and each mid index you checked?",
      understandingSummary: buildPendingSummaryPlaceholder(),
      runComplete: false,
      isFallback: false,
      state: {
        turnCount,
        hintsUsed: priorHints,
        clarificationUsed: true,
        status: "ACTIVE",
        customArray,
        customTarget,
      },
    };
  }

  // Hints
  const nextAction: TutorAction = priorHints === 0 ? "GIVE_HINT_1" : "GIVE_HINT_2";
  const nextHintsUsed = priorHints + 1;

  return {
    classification: normalizedClass,
    tutorAction: nextAction,
    detectedMisconception: rawPayload.detectedMisconception ?? "Incomplete trace",
    diagnosticQuestionAsked:
      rawPayload.diagnosticQuestionAsked ||
      (nextAction === "GIVE_HINT_1"
        ? "What are initial low, high, and mid for target " + customTarget + "?"
        : "What are your new low and high indices after the first comparison?"),
    tutorMessage:
      rawPayload.tutorMessage ||
      (nextAction === "GIVE_HINT_1"
        ? "Let's start from the first step: initialize low = 0 and high = " + (customArray.length - 1) + ". Compute mid = floor((low + high) / 2) and inspect array[mid] against target " + customTarget + "."
        : "Now compare array[mid] with target " + customTarget + " and determine whether to update low = mid + 1 or high = mid - 1."),
    understandingSummary: buildPendingSummaryPlaceholder(),
    runComplete: false,
    isFallback: false,
    state: {
      turnCount,
      hintsUsed: nextHintsUsed,
      clarificationUsed: priorClarification,
      status: "ACTIVE",
      customArray,
      customTarget,
    },
  };
}
