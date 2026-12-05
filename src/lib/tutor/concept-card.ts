export const CONCEPT_CARD = {
  learningObjective:
    'By the end of the interaction, the learner should be able to explain Binary Search on a sorted array, trace changes to search boundaries and identify the position of a target.',
  whatIsBinarySearch: [
    'Binary Search is an efficient searching algorithm used to find an element in a sorted collection.',
    'Instead of checking every element one by one, it repeatedly divides the search range into two halves.',
  ],
  howItWorksIntro: 'For an ascending sorted array:',
  howItWorksSteps: [
    {
      number: 1,
      text: 'Initialise low to the first index and high to the last index.',
    },
    {
      number: 2,
      text: 'Calculate:',
      formula: 'mid = floor((low + high) / 2)',
    },
    {
      number: 3,
      text: 'Compare the middle element with the target.',
      subSteps: [
        'If the middle element equals the target, it has been found.',
        'If the middle element is smaller than the target, update low = mid + 1.',
        'If the middle element is greater than the target, update high = mid - 1.',
      ],
    },
    {
      number: 4,
      text: 'Repeat while low <= high.',
    },
    {
      number: 5,
      text: 'If low > high, the target is not present.',
    },
  ],
  importantConcepts: [
    'The input must be sorted in ascending order.',
    'Array indexing starts from zero.',
    'Every iteration eliminates approximately half of the remaining search range.',
    'Time complexity: O(log n).',
    'Auxiliary space for iterative implementation: O(1).',
    'Assume all elements are distinct.',
  ],
} as const;

export const PRACTICE_PROBLEM = {
  array: [3, 8, 12, 17, 23, 31, 38, 42, 56] as const,
  target: 31,
  prompt: 'Explain how Binary Search locates the target.',
  expectedPoints: [
    'Initial low and high values.',
    'Mid index and corresponding array element in every iteration.',
    'How low or high changes after each comparison.',
    'Final index where the target is found.',
    'Number of middle elements inspected.',
  ],
} as const;

export const TUTORING_LIMITS = {
  maxTurns: 3,
  maxHints: 2,
  maxClarifications: 1,
  maxInputLength: 4000,
} as const;
