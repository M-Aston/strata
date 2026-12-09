import type { ResultTier } from './tiers';

export interface RoundRecord {
  prompt: string;
  answer: string; // what the player typed (or '' on timeout)
  matched: string; // canonical answer
  tier: ResultTier;
  points: number;
}

export interface DigRecord {
  dig: number;
  score: number;
  depth: number;
  rounds: RoundRecord[];
}

export interface Settings {
  sound: boolean;
  motion: boolean;
}

export interface Stats {
  played: number;
  totalScore: number;
  best: number;
  streak: number;
  maxStreak: number;
  lastDig: number;
  tiers: Record<ResultTier, number>;
}

interface Save {
  v: 1;
  settings: Settings;
  stats: Stats;
  digs: Record<string, DigRecord>;
}

const KEY = 'strata:v1';

function fresh(): Save {
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    v: 1,
    settings: { sound: true, motion: !reduce },
    stats: {
      played: 0,
      totalScore: 0,
      best: 0,
      streak: 0,
      maxStreak: 0,
      lastDig: 0,
      tiers: { core: 0, magma: 0, bedrock: 0, clay: 0, topsoil: 0, stalled: 0 },
    },
    digs: {},
  };
}

function load(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const data = JSON.parse(raw) as Save;
    const base = fresh();
    return {
      v: 1,
      settings: { ...base.settings, ...data.settings },
      stats: { ...base.stats, ...data.stats, tiers: { ...base.stats.tiers, ...data.stats?.tiers } },
      digs: data.digs ?? {},
    };
  } catch {
    return fresh();
  }
}

const save = load();

function persist(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* storage full or blocked: play on without saving */
  }
}

export const store = {
  get settings(): Settings {
    return save.settings;
  },
  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
    save.settings[key] = value;
    persist();
  },
  get stats(): Stats {
    return save.stats;
  },
  dig(dig: number): DigRecord | undefined {
    return save.digs[String(dig)];
  },
  /** Record a finished numbered dig. Only today's dig moves the streak. */
  recordDig(record: DigRecord, isToday: boolean): void {
    if (save.digs[String(record.dig)]) return;
    save.digs[String(record.dig)] = record;
    recordStats(record, isToday);
    persist();
  },
  /** Free digs and packs count towards totals but not streaks. */
  recordUnnumbered(record: DigRecord): void {
    recordStats(record, false);
    persist();
  },
};

function recordStats(record: DigRecord, isToday: boolean): void {
  const s = save.stats;
  s.played += 1;
  s.totalScore += record.score;
  s.best = Math.max(s.best, record.score);
  for (const r of record.rounds) s.tiers[r.tier] += 1;
  if (isToday) {
    s.streak = s.lastDig === record.dig - 1 ? s.streak + 1 : 1;
    s.lastDig = record.dig;
    s.maxStreak = Math.max(s.maxStreak, s.streak);
  }
}

/** Streak shown on the title screen: broken if yesterday was missed. */
export function liveStreak(today: number): number {
  const s = save.stats;
  return s.lastDig >= today - 1 ? s.streak : 0;
}
