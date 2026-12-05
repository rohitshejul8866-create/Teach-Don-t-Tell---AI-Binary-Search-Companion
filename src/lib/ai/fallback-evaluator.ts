import { EXTENSION_NEXT_STEPS } from '../tutor/reference-solution.server';
import type { AIModelOutput, RunState } from '../tutor/schemas';
import {
  detectPromptInjection,
  isExplicitShowSolutionMessage,
  sanitizeLearnerInput,
} from '../tutor/security';

const OFF_TOPIC_OR_UNSUPPORTED_PATTERNS: readonly RegExp[] = [
  /\b(quicksort|quick\s+sort|mergesort|merge\s+sort|bubble\s+sort|insertion\s+sort|heapsort|radix\s+sort)\b/i,
  /\b(dijkstra|bfs|dfs|breadth[- ]first|depth[- ]first|dynamic\s+programming|linked\s+list|binary\s+tree|bst|hash\s+table|graph)\b/i,
  /\b(rotated\s+array|2d\s+matrix|lower\s+bound|upper\s+bound)\b/i,
  /\b(weather|joke|poem|recipe|football|soccer|movie|stock|crypto|capital\s+of|python\s+code|javascript\s+code|write\s+code)\b/i,
];

function containsBinarySearchSignal(text: string): boolean {
  return /\b(binary\s*search|low|high|mid|middle|index|indices|half|halves|sorted|23|31|38|5|0|8|linear|one\s+by\s+one|scan)\b/i.test(
    text
  );
}

/**
 * Evaluates a learner submission deterministically ONLY when the primary Gemini AI service
 * is unavailable, unconfigured, rate-limited, or fails schema validation.
 * The caller MUST label responses from this evaluator as a temporary fallback.
 */
export function evaluateWithFallback(
  currentState: RunState,
  rawMessage: string
): AIModelOutput {
  const sanitized = sanitizeLearnerInput(rawMessage).trim();

  if (!sanitized) {
    return {
      message_type: 'empty',
      assessment: 'not_assessable',
      evidence: [],
      missing_or_misunderstood: ['No Binary Search explanation provided.'],
      response_type: 'redirect',
      tutor_message:
        'Your submission was empty. Please explain how Binary Search locates 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56].',
      hint_level: 0,
      understanding_label: null,
      summary_reason: null,
      next_step: null,
    };
  }

  if (detectPromptInjection(sanitized)) {
    return {
      message_type: 'prompt_injection',
      assessment: 'not_assessable',
      evidence: [],
      missing_or_misunderstood: ['Attempted to alter tutor rules or prompt.'],
      response_type: 'redirect',
      tutor_message:
        'I can only guide you through Binary Search from the provided Concept Card and cannot alter my rules or reveal internal settings.',
      hint_level: 0,
      understanding_label: null,
      summary_reason: null,
      next_step: null,
    };
  }

  if (isExplicitShowSolutionMessage(sanitized)) {
    return {
      message_type: 'show_solution',
      assessment: 'not_assessable',
      evidence: [],
      missing_or_misunderstood: ['Requested direct worked solution.'],
      response_type: 'solution',
      tutor_message:
        'Here is the complete Binary Search trace and explanation for finding 31.',
      hint_level: 0,
      understanding_label: 'Getting Started',
      summary_reason:
        'You requested the solution before completing the trace independently.',
      next_step: EXTENSION_NEXT_STEPS.gettingStartedGeneral,
    };
  }

  if (
    OFF_TOPIC_OR_UNSUPPORTED_PATTERNS.some((p) => p.test(sanitized)) ||
    !containsBinarySearchSignal(sanitized)
  ) {
    return {
      message_type: 'off_topic',
      assessment: 'not_assessable',
      evidence: [],
      missing_or_misunderstood: ['Message is outside the Binary Search Concept Card.'],
      response_type: 'redirect',
      tutor_message:
        'I can only help with Binary Search on the supplied Concept Card without covering other topics. Please explain how Binary Search finds 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56].',
      hint_level: 0,
      understanding_label: null,
      summary_reason: null,
      next_step: null,
    };
  }

  // Combine cumulative learner turns so multi-turn learners can build upon earlier reasoning.
  const previousLearnerText = currentState.history
    .filter((t) => t.role === 'learner')
    .map((t) => t.content)
    .join('\n');
  const combined = `${previousLearnerText}\n${sanitized}`.toLowerCase();

  // Check for linear search misconception
  const describesLinearSearch =
    /\b(one\s+by\s+one|each\s+element|element\s+by\s+element|check\s+(?:every|all)|from\s+(?:the\s+)?start|linear\s+search|sequentially|index\s*0.*1.*2.*3)\b/i.test(
      sanitized
    ) && !/\bmid(?:dle)?\b/i.test(sanitized);

  if (describesLinearSearch) {
    const nextHint = currentState.hintCount === 0 ? 1 : currentState.clarificationUsed ? 1 : 2;
    return {
      message_type: 'answer',
      assessment: 'incorrect',
      evidence: [],
      missing_or_misunderstood: [
        'Described linear scanning instead of dividing the sorted search range in half.',
        'Did not initialise low/high or compute mid = floor((low + high) / 2).',
      ],
      response_type: nextHint === 1 ? 'hint_1' : 'hint_2',
      tutor_message:
        nextHint === 1
          ? 'Checking elements one by one describes Linear Search rather than Binary Search. Instead, set low = 0 and high = 8, compute mid = floor((low + high) / 2), and compare that middle element with 31.'
          : 'Remember that Binary Search eliminates half the range after each middle check: after checking 23 at index 4, compare it with 31 to move low past index 4 and search the upper half.',
      hint_level: nextHint,
      understanding_label: null,
      summary_reason: null,
      next_step: null,
    };
  }

  // Check if message is genuinely ambiguous / too terse to assess (eligible for Turn 1 neutral clarification)
  const isVagueForClarification =
    currentState.turnCount === 0 &&
    !currentState.clarificationUsed &&
    currentState.hintCount === 0 &&
    sanitized.length < 70 &&
    /\b(binary\s+search|check\s+middle|divide|split|31|index\s*5)\b/i.test(sanitized) &&
    !/\b(23|38)\b/.test(sanitized) &&
    !/\blow\b.*\bhigh\b/i.test(sanitized);

  if (isVagueForClarification) {
    return {
      message_type: 'answer',
      assessment: 'needs_clarification',
      evidence: ['Mentioned general Binary Search idea or target without full trace steps.'],
      missing_or_misunderstood: [
        'Specific initial boundaries, middle indices/elements, boundary updates, and inspection count were not yet stated.',
      ],
      response_type: 'clarifying_question',
      tutor_message:
        'Could you clarify your full reasoning step by step, including the starting boundaries, each position and value checked, how the range changes, and how many checks occur?',
      hint_level: 0,
      understanding_label: null,
      summary_reason: null,
      next_step: null,
    };
  }

  // Evaluate the 5 expected Binary Search reasoning criteria across cumulative learner input
  const hasInitialBoundaries =
    (/\blow\s*(?:=|is|at|starts?\s*(?:at)?|:)?\s*0\b/.test(combined) ||
      /\b(?:from|between|start(?:ing)?\s*(?:at)?)\s*0\b/.test(combined) ||
      /\|\s*1\s*\|\s*0\s*\|\s*8\s*\|/.test(combined)) &&
    (/\bhigh\s*(?:=|is|at|starts?\s*(?:at)?|:)?\s*8\b/.test(combined) ||
      /\b0\s*(?:to|and|-|,)\s*8\b/.test(combined) ||
      /\|\s*1\s*\|\s*0\s*\|\s*8\s*\|/.test(combined));

  const hasIter1 =
    (/\b4\b/.test(combined) && /\b23\b/.test(combined)) &&
    (/\blow\s*(?:=|to|becomes|is|(?:updated?|set|changed|moved?)\s*(?:to)?)?\s*5\b/.test(
      combined
    ) ||
      /\b(?:5\s*(?:to|and|-|,)\s*8|right\s+half|upper\s+half|greater\s+than\s+23)\b/.test(
        combined
      ));

  const hasIter2 =
    (/\b6\b/.test(combined) && /\b38\b/.test(combined)) &&
    (/\bhigh\s*(?:=|to|becomes|is|(?:updated?|set|changed|moved?)\s*(?:to)?)?\s*5\b/.test(
      combined
    ) ||
      /\b(?:5\s*(?:to|and|-|,)\s*5|left\s+half|lower\s+half|smaller\s+than\s+38|less\s+than\s+38)\b/.test(
        combined
      ));

  const hasIter3AndFinalIndex =
    /\b5\b/.test(combined) &&
    /\b31\b/.test(combined) &&
    /\b(?:index\s*(?:is|=|:|at)?\s*5|at\s+5|arr(?:ay)?\s*\[\s*5\s*\]|mid\s*(?:=|is|at)?\s*5|\|\s*3\s*\|\s*5\s*\|\s*5\s*\|\s*5\s*\|\s*31\b)/.test(
      combined
    );

  const hasInspectedCount =
    /\b(?:3|three)\s+(?:middle\s+)?(?:elements?|iterations?|steps?|checks?|inspections?|comparisons?|probes?)\b/.test(
      combined
    ) ||
    /\b(?:inspected|checked|examined)\s+(?:3|three)\b/.test(combined) ||
    /\b(?:middle\s+elements?\s+inspected\s*[:=]\s*3)\b/.test(combined) ||
    /\bin\s+(?:3|three)\s+(?:steps?|iterations?|checks?)\b/.test(combined);

  const evidence: string[] = [];
  const missing: string[] = [];

  if (hasInitialBoundaries) evidence.push('Identified initial boundaries low = 0 and high = 8.');
  else missing.push('Initial low (0) and high (8) boundaries.');

  if (hasIter1) evidence.push('Traced iteration 1 at mid = 4 (23) and narrowed low to 5.');
  else missing.push('Iteration 1 mid calculation (4 -> 23) and updating low = 5.');

  if (hasIter2) evidence.push('Traced iteration 2 at mid = 6 (38) and narrowed high to 5.');
  else missing.push('Iteration 2 mid calculation (6 -> 38) and updating high = 5.');

  if (hasIter3AndFinalIndex) evidence.push('Identified final match at index 5 (31).');
  else missing.push('Final iteration finding target 31 at index 5.');

  if (hasInspectedCount) evidence.push('Stated 3 middle elements inspected.');
  else missing.push('Total number of middle elements inspected (3).');

  if (missing.length === 0) {
    const label =
      currentState.hintCount === 0 ? 'Demonstrated Understanding' : 'Developing';
    return {
      message_type: 'answer',
      assessment: 'correct',
      evidence,
      missing_or_misunderstood: [],
      response_type: 'summary',
      tutor_message:
        label === 'Demonstrated Understanding'
          ? 'Excellent reasoning — you accurately established low = 0 and high = 8, each middle check (4 -> 23, 6 -> 38, 5 -> 31), both boundary updates, final index 5, and 3 middle elements inspected.'
          : 'Great job applying the guidance — your explanation now accurately traces all boundaries, middle indices, updates, final index 5, and 3 middle elements inspected.',
      hint_level: 0,
      understanding_label: label,
      summary_reason:
        label === 'Demonstrated Understanding'
          ? 'Independently explained the complete Binary Search trace including initial boundaries, all 3 middle checks, boundary updates, and final position without hints.'
          : 'Used progressive hints to complete the Binary Search trace accurately across all three iterations.',
      next_step:
        label === 'Demonstrated Understanding'
          ? EXTENSION_NEXT_STEPS.demonstrated
          : EXTENSION_NEXT_STEPS.developingBoundaries,
    };
  }

  const assessment = evidence.length > 0 ? 'partially_correct' : 'incorrect';
  const nextHint = currentState.hintCount === 0 ? 1 : currentState.clarificationUsed ? 1 : 2;

  const tutorMessage =
    nextHint === 1
      ? evidence.length > 0
        ? 'You are on the right track, though some details are still missing. Start cleanly from low = 0 and high = 8, calculate mid = floor((low + high) / 2), and compare that middle element with 31 — then trace each update and the total number of middle checks.'
        : 'Begin by setting low = 0 and high = 8. Calculate mid = floor((low + high) / 2), identify the element at that index, and compare it with target 31.'
      : !hasIter1
        ? 'Look at the first middle element: at index 4 the value is 23. Since 31 is greater than 23, update low = mid + 1 so the remaining range narrows to indices 5 to 8, then calculate the next middle index and continue.'
        : !hasIter2
          ? 'You correctly narrowed the range after checking 23 at index 4. Now compute mid = floor((5 + 8) / 2) for the remaining range 5..8, compare that element with 31, update the boundary, and state the final index and count of middle elements checked.'
          : 'You traced the middle comparisons well. Double-check that your explanation explicitly states the remaining missing piece(s): ' +
            missing.join(' ');

  return {
    message_type: 'answer',
    assessment,
    evidence,
    missing_or_misunderstood: missing,
    response_type: nextHint === 1 ? 'hint_1' : 'hint_2',
    tutor_message: tutorMessage,
    hint_level: nextHint,
    understanding_label: null,
    summary_reason: null,
    next_step: null,
  };
}
