import type { Answer, Prompt } from './prompts';

const LEADING = /^(the|a|an)\s+/;

function singular(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (/(ses|xes|ches|shes|zes)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us')) return word.slice(0, -1);
  return word;
}

export function normalize(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\+\+/g, ' plus plus ') // C++
    .replace(/#/g, ' sharp ') // C#, F#
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(LEADING, '');
}

/** Normalised, singular words with the prompt's filler words removed. */
export function wordsOf(input: string, strip: readonly string[] = []): string[] {
  const words = normalize(input).split(' ').filter(Boolean).map(singular);
  const stripSet = new Set(strip.map((w) => singular(normalize(w))));
  const kept = words.filter((w) => !stripSet.has(w));
  return kept.length ? kept : words;
}

/** Comparison key: normalised, prompt filler words removed, singular, no spaces. */
export function keyOf(input: string, strip: readonly string[] = []): string {
  return wordsOf(input, strip).join('');
}

export function levenshtein(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    let rowMin = prev[0];
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
      if (prev[j] < rowMin) rowMin = prev[j];
    }
    if (rowMin > max) return max + 1;
  }
  return prev[b.length];
}

export function allowance(len: number): number {
  if (len >= 9) return 2;
  if (len >= 5) return 1;
  return 0;
}

export interface Match {
  answer: Answer;
  /** false: a guess (typo, extra or missing words) the player should confirm. */
  exact: boolean;
}

interface AliasKey {
  answer: Answer;
  key: string;
  words: string[];
}

const keyCache = new WeakMap<Prompt, AliasKey[]>();

/** Call after changing a prompt's answers (live lookups add some mid-game). */
export function forgetKeys(prompt: Prompt): void {
  keyCache.delete(prompt);
}

function aliasKeys(prompt: Prompt): AliasKey[] {
  let keys = keyCache.get(prompt);
  if (!keys) {
    keys = [];
    for (const answer of prompt.answers) {
      for (const alias of answer.aliases) {
        const words = wordsOf(alias, prompt.strip);
        keys.push({ answer, key: words.join(''), words });
      }
    }
    keyCache.set(prompt, keys);
  }
  return keys;
}

/**
 * Find the answer a player meant. Exact matches (ignoring case, accents,
 * plurals and filler words) count straight away; anything else is a
 * suggestion: a small typo, extra words around a known answer
 * ("red scotch bonnet"), or part of a longer one ("bonnet").
 */
export function matchAnswer(prompt: Prompt, input: string): Match | null {
  const words = wordsOf(input, prompt.strip);
  const key = words.join('');
  if (!key) return null;
  let best: Answer | null = null;
  let bestScore = Infinity;
  const consider = (answer: Answer, score: number) => {
    if (score < bestScore) {
      bestScore = score;
      best = answer;
    }
  };
  for (const a of aliasKeys(prompt)) {
    if (a.key === key) return { answer: a.answer, exact: true };

    // typo
    const max = allowance(Math.min(a.key.length, key.length));
    if (max > 0) {
      const d = levenshtein(key, a.key, max);
      // a different first letter is usually a different word, not a slip
      if (d <= max) consider(a.answer, d + (key[0] !== a.key[0] ? 0.75 : 0));
    }

    // extra words around a known answer
    if (a.key.length >= 4 && words.length > a.words.length && a.words.every((w) => words.includes(w))) {
      consider(a.answer, 1 + (words.length - a.words.length) * 0.5 - a.key.length * 0.01);
    }

    // part of a longer answer
    if (key.length >= 4 && a.words.length > words.length && words.every((w) => a.words.includes(w))) {
      consider(a.answer, 1.5 + (a.words.length - words.length) * 0.5);
    }
  }
  return best ? { answer: best, exact: false } : null;
}
