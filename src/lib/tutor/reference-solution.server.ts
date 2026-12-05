import type { SolutionPayload, TraceRow } from './schemas';

export const INTERNAL_TRACE_ROWS: readonly TraceRow[] = [
  {
    iteration: 1,
    low: 0,
    high: 8,
    mid: 4,
    arrayMid: 23,
    decision: '31 is greater. Set low = 5',
  },
  {
    iteration: 2,
    low: 5,
    high: 8,
    mid: 6,
    arrayMid: 38,
    decision: '31 is smaller. Set high = 5',
  },
  {
    iteration: 3,
    low: 5,
    high: 5,
    mid: 5,
    arrayMid: 31,
    decision: 'Target found',
  },
] as const;

export const INTERNAL_REFERENCE_SOLUTION: SolutionPayload = {
  trace: [...INTERNAL_TRACE_ROWS],
  finalResult: {
    target: 31,
    index: 5,
    middleElementsInspected: 3,
    searchSuccessful: true,
    midSequence: [4, 6, 5],
  },
  explanation:
    'Start with low = 0 and high = 8. First, mid = floor((0 + 8) / 2) = 4, where array[4] = 23. Since 31 > 23, discard the left half and set low = 5. Next, mid = floor((5 + 8) / 2) = 6, where array[6] = 38. Since 31 < 38, discard the right half and set high = 5. Finally, mid = floor((5 + 5) / 2) = 5, where array[5] = 31, matching the target. Target 31 is found at index 5 after inspecting 3 middle elements (indices 4, 6, and 5).',
};

export const EXTENSION_NEXT_STEPS = {
  demonstrated:
    'Trace how Binary Search behaves when searching this same array for an absent target such as 25, explaining how low and high cross until low > high.',
  developingBoundaries:
    'Practise updating low = mid + 1 and high = mid - 1 after each comparison on a new sorted array.',
  developingMid:
    'Trace how mid = floor((low + high) / 2) changes across successive iterations without skipping steps.',
  gettingStartedLinear:
    'Compare Binary Search against checking elements one by one, focusing on how mid divides the remaining range in half each step.',
  gettingStartedGeneral:
    'Practise tracing initial low and high boundaries, mid calculations, and boundary updates for a different target in the same array.',
} as const;
