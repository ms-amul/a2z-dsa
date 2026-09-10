import type { A2ZSheet, Topic } from '@/app/types';

export const CONTEXT_TOPICS = [
  'Arrays', 'Strings', 'Searching', 'Sorting', 'Linked Lists', 'Recursion',
  'Bit Manipulation', 'Stack', 'Queue', 'Greedy', 'Binary Trees',
  'Binary Search Trees', 'Heaps', 'Graphs', 'Dynamic Programming', 'Tries',
  'Math & Number Theory', 'Sliding Window & Two Pointer',
] as const;

export type ContextTopic = typeof CONTEXT_TOPICS[number];
export type ContestDifficulty = 'all' | '0' | '1' | '2';

export const CONTEST_DIFFICULTIES = [
  { value: 'all', label: 'Any level' },
  { value: '0', label: 'Easy' },
  { value: '1', label: 'Medium' },
  { value: '2', label: 'Hard' },
] as const;

export const DIFFICULTIES = [
  { value: 'all' as const, label: 'Mixed' },
  { value: '0' as const, label: 'Easy' },
  { value: '1' as const, label: 'Medium' },
  { value: '2' as const, label: 'Hard' },
];

export const CONTEST_COUNTS = [5, 10, 15, 20] as const;

export function flattenTopics(sheet: A2ZSheet): Topic[] {
  return sheet.flatMap(step => step.sub_steps.flatMap(subStep => subStep.topics));
}

export function flattenSheet(sheet: A2ZSheet): Topic[] {
  return flattenTopics(sheet);
}

export function parseTopicLabels(topic: Topic): string[] {
  try {
    const parsed = JSON.parse(topic.ques_topic || '[]') as Array<{ label?: string }>;
    return parsed.map(item => item.label).filter((label): label is string => Boolean(label && label !== 'Data Structures'));
  } catch {
    return [];
  }
}

function normalized(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function topicMatchesContext(topic: Topic, context: ContextTopic): boolean {
  const labels = parseTopicLabels(topic).map(normalized);
  const matches = (term: string) => labels.some(label => label.includes(term));
  if (context === 'Arrays') return matches('array');
  if (context === 'Strings') return matches('string');
  if (context === 'Searching') return matches('search');
  if (context === 'Sorting') return matches('sort');
  if (context === 'Linked Lists') return matches('linked list');
  if (context === 'Recursion') return matches('recursion');
  if (context === 'Bit Manipulation') return matches('bit');
  if (context === 'Stack') return matches('stack');
  if (context === 'Queue') return matches('queue');
  if (context === 'Greedy') return matches('greedy');
  if (context === 'Binary Trees') return labels.some(label => label.includes('binary tree') && !label.includes('search tree'));
  if (context === 'Binary Search Trees') return matches('binary search tree');
  if (context === 'Heaps') return matches('heap');
  if (context === 'Graphs') return matches('graph');
  if (context === 'Dynamic Programming') return matches('dynamic programming');
  if (context === 'Tries') return matches('trie');
  if (context === 'Math & Number Theory') return matches('math') || matches('number');
  return matches('sliding window') || matches('two pointer');
}

export function getContestTopics(_sheet: A2ZSheet): string[] {
  return [...CONTEXT_TOPICS];
}

export function getContestPool(sheet: A2ZSheet, topics: string[], difficulty: string): Topic[] {
  return flattenTopics(sheet).filter(question => {
    const isKnownContext = (t: string) => (CONTEXT_TOPICS as readonly string[]).includes(t);
    const matchesTopic = topics.includes('all') || topics.some(t => 
      isKnownContext(t)
        ? topicMatchesContext(question, t as ContextTopic)
        : parseTopicLabels(question).includes(t)
    );
    const matchesDifficulty = difficulty === 'all' || question.difficulty === Number(difficulty);
    return matchesTopic && matchesDifficulty;
  });
}

export function seededShuffle<T>(items: T[], seed: number | string): T[] {
  let state = typeof seed === 'number'
    ? seed >>> 0
    : Array.from(seed).reduce((hash, character) => ((hash * 31) + character.charCodeAt(0)) >>> 0, 2166136261);
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const swapIndex = state % (index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}
