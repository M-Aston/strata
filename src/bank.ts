import { CURATED, CATEGORIES, type Answer, type Prompt } from './prompts';
import { keyOf } from './match';
import type { AnswerTier } from './tiers';
import generated from './generated-answers.json';

/** Shape of src/generated-answers.json, written by scripts/build-answers.ts. */
export interface GeneratedFile {
  generatedAt: string;
  prompts: Record<string, GeneratedPrompt>;
}

export interface GeneratedPrompt {
  /** Wikidata pattern binding ?item: what counts as an answer. */
  source: string;
  /** log10 popularity cut-offs between topsoil|clay|bedrock|magma (missing in old files). */
  bounds?: number[];
  metric?: 'views' | 'sitelinks';
  exclude?: string;
  trim?: string;
  answers: { text: string; aliases: string[]; tier: AnswerTier; views: number }[];
}

/**
 * Adds generated answers to the hand-written prompts. Hand-written answers
 * always win: a generated answer whose spelling matches one already listed is
 * skipped, and generated answers can never be the Core.
 */
function merge(curated: Prompt[], gen: GeneratedFile): Prompt[] {
  return curated.map((p) => {
    const extra = gen.prompts[p.id];
    if (!extra) return p;
    const taken = new Set(p.answers.flatMap((a) => a.aliases.map((al) => keyOf(al, p.strip))));
    const added: Answer[] = [];
    for (const g of extra.answers) {
      if (g.tier === 'core') continue;
      const keys = g.aliases.map((al) => keyOf(al, p.strip));
      if (keys.some((k) => !k || taken.has(k))) {
        // keep the answer if only some of its alternative spellings clash
        const free = g.aliases.filter((_, i) => keys[i] && !taken.has(keys[i]));
        if (!free.length || taken.has(keyOf(g.text, p.strip))) continue;
        free.forEach((al) => taken.add(keyOf(al, p.strip)));
        added.push({ text: g.text, aliases: free, tier: g.tier });
        continue;
      }
      keys.forEach((k) => taken.add(k));
      added.push({ text: g.text, aliases: g.aliases, tier: g.tier });
    }
    return { ...p, answers: [...p.answers, ...added] };
  });
}

export const GENERATED = generated as GeneratedFile;
export const PROMPTS: Prompt[] = merge(CURATED, GENERATED);
export { CATEGORIES };
