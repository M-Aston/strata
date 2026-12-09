import { PROMPTS } from './bank';
import type { Prompt } from './prompts';

// Dig #1 was 1 November 2026 (local time).
const EPOCH = new Date(2026, 10, 1);
export const PROMPTS_PER_DIG = 7;
const DAY_MS = 86_400_000;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled<T>(list: readonly T[], rand: () => number): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function localMidnight(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Dig number for a date: 1 on the epoch day. */
export function digNumber(date = new Date()): number {
  return Math.round((localMidnight(date) - EPOCH.getTime()) / DAY_MS) + 1;
}

export function dateForDig(dig: number): Date {
  return new Date(EPOCH.getFullYear(), EPOCH.getMonth(), EPOCH.getDate() + dig - 1);
}

export function msUntilNextDig(now = new Date()): number {
  return localMidnight(now) + DAY_MS - now.getTime();
}

/**
 * The prompts for a dig. Walks through a fixed shuffle of every prompt in
 * cycles so consecutive days never repeat; each cycle reshuffles.
 */
export function promptsForDig(dig: number): Prompt[] {
  const n = PROMPTS.length;
  const perCycle = Math.floor(n / PROMPTS_PER_DIG);
  const idx = Math.max(0, dig - 1);
  const cycle = Math.floor(idx / perCycle);
  const slot = idx % perCycle;
  const order = shuffled(PROMPTS, mulberry32(0x5717a + cycle * 7919));
  return order.slice(slot * PROMPTS_PER_DIG, slot * PROMPTS_PER_DIG + PROMPTS_PER_DIG);
}

export function randomPrompts(pool: readonly Prompt[] = PROMPTS): Prompt[] {
  return shuffled(pool, Math.random).slice(0, PROMPTS_PER_DIG);
}
