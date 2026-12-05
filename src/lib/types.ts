export type LearnerClassification =
  | "CORRECT"
  | "PARTIAL"
  | "INCORRECT"
  | "OFF_TOPIC"
  | "EMPTY"
  | "PROMPT_INJECTION"
  | "SHOW_SOLUTION";

export type TutorAction =
  | "COMPLETE_SUCCESS"
  | "ASK_CLARIFICATION"
  | "GIVE_HINT_1"
  | "GIVE_HINT_2"
  | "REVEAL_SOLUTION"
  | "REDIRECT";

export type UnderstandingLabel =
  | "Demonstrated Understanding"
  | "Developing"
  | "Getting Started";

export interface UnderstandingSummary {
  label: UnderstandingLabel;
  evidenceExplanation: string;
  nextStepRecommendation: string;
}

export interface GeminiTutorPayload {
  classification: LearnerClassification;
  tutorAction: TutorAction;
  detectedMisconception: string | null;
  diagnosticQuestionAsked: string;
  tutorMessage: string;
  understandingSummary: UnderstandingSummary;
}

export interface TutorRequestState {
  turnCount: number; // Current learner turn being evaluated (1, 2, or 3)
  hintsUsed: number; // Progressive hints given prior to this turn (0, 1, or 2)
  clarificationUsed: boolean; // Whether Turn 1 neutral clarification was used
  showSolutionRequested: boolean; // Explicit UI Show Solution trigger
  customArray: number[];
  customTarget: number;
}

export interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}

export interface TutorApiRequest {
  messages: ChatHistoryItem[];
  state: TutorRequestState;
}

export interface TutorApiResponse extends GeminiTutorPayload {
  runComplete: boolean;
  isFallback: boolean;
  state: {
    turnCount: number;
    hintsUsed: number;
    clarificationUsed: boolean;
    status: "ACTIVE" | "COMPLETED";
    customArray: number[];
    customTarget: number;
  };
}

export interface UIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  turnNumber: number;
  classification?: LearnerClassification;
  tutorAction?: TutorAction;
  detectedMisconception?: string | null;
  diagnosticQuestionAsked?: string;
  isFallback?: boolean;
}
