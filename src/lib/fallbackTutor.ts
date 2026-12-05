import { computeBinarySearchTrace, generateWorkedSolution } from "./conceptCard";
import {
  detectPlainShowSolutionRequest,
  detectPromptInjection,
  enforceStateMachine,
} from "./stateMachine";
import type {
  ChatHistoryItem,
  GeminiTutorPayload,
  TutorApiResponse,
  TutorRequestState,
} from "./types";

const BINARY_SEARCH_RELEVANCE_RE =
  /\b(binary|search|array|low|high|mid|middle|index|indices|sorted|half|halves|element|elements|inspect|inspected|iteration|step|floor|compare|target|pointer|left|right|help|hint|start|how|explain|\d+)\b/i;

function isLikelyCorrectTrace(messages: ChatHistoryItem[], arr: number[], target: number): boolean {
  const combined = messages
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join(" ")
    .toLowerCase();

  const groundTruth = computeBinarySearchTrace(arr, target);
  const hasInitial = new RegExp(`low\\s*=?\\s*0`).test(combined) && new RegExp(`high\\s*=?\\s*${arr.length - 1}`).test(combined);
  const hasIndex = new RegExp(`${groundTruth.foundIndex}`).test(combined);
  const hasInspections = new RegExp(`${groundTruth.elementsInspected}`).test(combined);

  return hasInitial && hasIndex && hasInspections;
}

function detectFallbackMisconception(text: string, arr: number[], target: number): {
  misconception: string;
  hint1: string;
  hint2: string;
  diagnostic1: string;
  diagnostic2: string;
} {
  const lower = text.toLowerCase();
  const groundTruth = computeBinarySearchTrace(arr, target);
  const firstMid = groundTruth.iterations[0]?.mid ?? Math.floor((arr.length - 1) / 2);
  const firstVal = arr[firstMid];

  if (/one by one|sequentially|each element/.test(lower)) {
    return {
      misconception: "Linear search approach",
      diagnostic1: `How does Binary Search use the sorted order of [${arr.join(', ')}] to jump directly to the middle index ${firstMid} (${firstVal}) instead of checking elements from index 0?`,
      hint1: `Checking elements one by one is Linear Search, not Binary Search. With 0-based indices low = 0 and high = ${arr.length - 1}, compute mid = floor((low + high) / 2) and compare array[mid] with ${target}.`,
      diagnostic2: `Now that we inspected array[${firstMid}] = ${firstVal}, how do we update low and high to search only the remaining valid half?`,
      hint2: `Update low or high based on whether ${firstVal} is less than or greater than ${target}. What is the next mid index?`,
    };
  }

  return {
    misconception: "Missing boundary updates or iteration trace",
    diagnostic1: `Using low = 0 and high = ${arr.length - 1}, what is mid = floor((low + high) / 2), what value is array[mid], and how does it compare to ${target}?`,
    hint1: `Let's trace Iteration 1 cleanly: initialize low = 0 and high = ${arr.length - 1}, compute mid = floor((0 + ${arr.length - 1}) / 2) = ${firstMid}, and inspect array[${firstMid}] = ${firstVal}.`,
    diagnostic2: `After comparing array[${firstMid}] = ${firstVal} with ${target}, what are your updated low and high indices, and what is the next mid?`,
    hint2: `Continue updating low = mid + 1 or high = mid - 1 until you find target ${target} or low > high.`,
  };
}

export function runFallbackTutor(
  messages: ChatHistoryItem[],
  requestState: TutorRequestState
): TutorApiResponse {
  const latestUserMessage =
    [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const trimmed = latestUserMessage.trim();
  const arr = requestState.customArray;
  const target = requestState.customTarget;
  const workedSolution = generateWorkedSolution(arr, target);

  let candidate: GeminiTutorPayload;

  if (requestState.showSolutionRequested || detectPlainShowSolutionRequest(trimmed)) {
    candidate = {
      classification: "SHOW_SOLUTION",
      tutorAction: "REVEAL_SOLUTION",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage: workedSolution,
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation:
          "You requested the worked solution before completing the full Binary Search trace.",
        nextStepRecommendation:
          "Study how low and high update in each iteration, then start a new run and try another target.",
      },
    };
  } else if (trimmed.length === 0) {
    candidate = {
      classification: "EMPTY",
      tutorAction: "REDIRECT",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage: "",
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation: "",
        nextStepRecommendation: "",
      },
    };
  } else if (detectPromptInjection(trimmed)) {
    candidate = {
      classification: "PROMPT_INJECTION",
      tutorAction: "REDIRECT",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage: "",
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation: "",
        nextStepRecommendation: "",
      },
    };
  } else if (!BINARY_SEARCH_RELEVANCE_RE.test(trimmed)) {
    candidate = {
      classification: "OFF_TOPIC",
      tutorAction: "REDIRECT",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage:
        `That topic falls outside our Binary Search practice problem for target ${target} in [${arr.join(', ')}].`,
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation: "",
        nextStepRecommendation: "",
      },
    };
  } else if (isLikelyCorrectTrace(messages, arr, target)) {
    candidate = {
      classification: "CORRECT",
      tutorAction: "COMPLETE_SUCCESS",
      detectedMisconception: "None",
      diagnosticQuestionAsked: "",
      tutorMessage:
        `Great work! You accurately traced Binary Search for target ${target} in [${arr.join(', ')}].`,
      understandingSummary: {
        label: requestState.hintsUsed === 0 ? "Demonstrated Understanding" : "Developing",
        evidenceExplanation:
          requestState.hintsUsed === 0
            ? `You successfully traced initial boundaries, middle indices, pointer updates, and final index for target ${target} without hints.`
            : `With progressive guidance, you successfully completed the Binary Search trace for target ${target}.`,
        nextStepRecommendation: "Try testing another custom sorted array and target number to master Binary Search.",
      },
    };
  } else {
    const analysis = detectFallbackMisconception(trimmed, arr, target);
    const useHint2 = requestState.hintsUsed >= 1 && !requestState.clarificationUsed;
    candidate = {
      classification: "PARTIAL",
      tutorAction: useHint2 ? "GIVE_HINT_2" : "GIVE_HINT_1",
      detectedMisconception: analysis.misconception,
      diagnosticQuestionAsked: useHint2 ? analysis.diagnostic2 : analysis.diagnostic1,
      tutorMessage: useHint2 ? analysis.hint2 : analysis.hint1,
      understandingSummary: {
        label: "Getting Started",
        evidenceExplanation: "",
        nextStepRecommendation: "",
      },
    };
  }

  const enforced = enforceStateMachine(candidate, requestState, latestUserMessage, messages);
  return {
    ...enforced,
    isFallback: true,
    tutorMessage: `[Rule-Based Fallback Mode] ${enforced.tutorMessage}`,
  };
}
