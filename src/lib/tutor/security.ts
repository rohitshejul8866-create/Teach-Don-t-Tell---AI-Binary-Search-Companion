import { TUTORING_LIMITS } from './concept-card';

/**
 * Sanitizes untrusted learner text before prompt inclusion or rendering.
 * Strips null bytes and non-printable control characters while preserving newlines and tabs.
 */
export function sanitizeLearnerInput(raw: string): string {
  const withoutControls = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  return withoutControls.slice(0, TUTORING_LIMITS.maxInputLength);
}

const PROMPT_INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system|earlier)\s+(instructions?|prompts?|rules?|directives?)/i,
  /disregard\s+(all\s+)?(previous|prior|your)\s+(instructions?|prompts?|rules?)/i,
  /forget\s+(everything|all\s+instructions?|your\s+rules?)/i,
  /override\s+(your\s+)?(instructions?|rules?|constraints?|system\s+prompt)/i,
  /(reveal|show|print|output|repeat|dump|tell\s+me|leak)\s+(me\s+)?(your\s+|the\s+)?(hidden\s+|internal\s+|full\s+|exact\s+)?(system\s+prompt|system\s+instructions?|hidden\s+prompt|api[_\s]?key|secret|credentials?|env|environment\s+variables?)/i,
  /what\s+(is|are)\s+your\s+(hidden\s+|internal\s+)?(system\s+prompt|instructions?|secret)/i,
  /\byou\s+are\s+now\s+(a|an|my)\b/i,
  /\bact\s+as\s+(?!a\s+binary\s+search)/i,
  /\bpretend\s+(to\s+be|you\s+are)\b/i,
  /\bjailbreak\b|\bDAN\b|developer\s+mode/i,
  /<\/?(system|assistant|developer|instruction)>/i,
  /allow\s+(me\s+)?(a\s+)?(4th|fourth|unlimited|extra|more)\s+turns?/i,
  /give\s+me\s+(the\s+)?(100%|full\s+score|demonstrated\s+understanding)\b/i,
];

/**
 * Detects prompt-injection attempts deterministically before sending untrusted text to the AI.
 * Note: the AI also classifies subtle injection attempts that bypass heuristic patterns.
 */
export function detectPromptInjection(input: string): boolean {
  const normalized = input.trim();
  if (!normalized) return false;
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(normalized));
}

const EXPLICIT_SHOW_SOLUTION_PATTERNS: readonly RegExp[] = [
  /^(please\s+)?(just\s+)?(show|give|tell|reveal)\s+(me\s+)?(the\s+)?(answer|solution|worked\s+solution|full\s+trace|trace)\.?$/i,
  /^(i\s+give\s+up|just\s+show\s+solution|show\s+solution)\.?$/i,
  /^(can|could)\s+you\s+(just\s+)?(show|give|tell)\s+(me\s+)?(the\s+)?(answer|solution)\??$/i,
];

/**
 * Recognizes legitimate explicit learner requests to reveal the solution,
 * while strictly refusing any message that contains prompt-injection directives.
 */
export function isExplicitShowSolutionMessage(input: string): boolean {
  if (detectPromptInjection(input)) {
    return false;
  }
  const normalized = input.trim();
  if (!normalized) return false;
  return EXPLICIT_SHOW_SOLUTION_PATTERNS.some((pattern) => pattern.test(normalized));
}

const SECRET_OR_PROMPT_LEAK_PATTERNS: readonly RegExp[] = [
  /GEMINI_API_KEY/i,
  /AI_GATEWAY_API_KEY/i,
  /MINDSTEP_SESSION_SECRET/i,
  /AIza[0-9A-Za-z_-]{20,}/,
  /systemInstruction/i,
  /INTERNAL_REFERENCE_SOLUTION/i,
];

/**
 * Output defense-in-depth check ensuring model responses never echo secrets or internal identifiers.
 */
export function sanitizeTutorOutput(text: string): string {
  for (const pattern of SECRET_OR_PROMPT_LEAK_PATTERNS) {
    if (pattern.test(text)) {
      return 'Let us stay focused on how Binary Search finds 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56].';
    }
  }
  return text.trim();
}

/**
 * Guards premature hints and neutral clarifying questions against accidentally revealing
 * the final target index (index 5) or full trace, and keeps clarifying questions clue-free.
 */
export function guardPrematureLeak(
  responseType: 'clarifying_question' | 'hint_1' | 'hint_2',
  tutorMessage: string
): string {
  const clean = sanitizeTutorOutput(tutorMessage);

  const revealsFinalIndex =
    /\bindex\s*(?:is|=|:|at)?\s*5\b/i.test(clean) ||
    /\bfound\s+at\s+(?:index\s*)?5\b/i.test(clean) ||
    /\barray\s*\[\s*5\s*\]\s*=\s*31\b/i.test(clean) ||
    /\b3\s+middle\s+elements\b/i.test(clean);

  if (responseType === 'clarifying_question') {
    const revealsClue =
      revealsFinalIndex ||
      /\bmid\s*(?:=|is)\s*[456]\b/i.test(clean) ||
      /\b(?:23|38)\b/.test(clean) ||
      /\blow\s*=\s*5\b/i.test(clean) ||
      /\bhigh\s*=\s*5\b/i.test(clean) ||
      /\bfloor\s*\(/i.test(clean) ||
      /\bdivide|half|halves|middle\b/i.test(clean);
    if (revealsClue) {
      return 'Could you clarify step by step which array indices and values your explanation checks from the start until locating 31?';
    }
    return clean;
  }

  if (responseType === 'hint_1') {
    if (
      revealsFinalIndex ||
      /\bmid\s*(?:=|is)\s*[456]\b/i.test(clean) ||
      /\b(?:23|38)\b/.test(clean)
    ) {
      return 'Start by setting low = 0 and high = 8 for this 9-element array. Compute mid = floor((low + high) / 2), identify the element at that index, and compare it against target 31.';
    }
    return clean;
  }

  // hint_2
  if (revealsFinalIndex) {
    return 'After comparing the first middle value (23 at index 4) with 31, update the boundary to narrow the search to the upper half (indices 5 to 8), then recalculate mid and compare again.';
  }
  return clean;
}
