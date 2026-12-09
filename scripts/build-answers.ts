/**
 * Expands the answer lists from Wikidata and rates rarity with Wikipedia page views.
 *
 *   npm run answers                 # every prompt that has a source below
 *   npm run answers -- dog cheese   # just these prompts
 *   npm run answers -- --fast       # skip page views; rank by number of Wikipedias instead
 *   npm run answers -- --fresh      # ignore the download cache
 *
 * For each prompt with a SOURCE it:
 *   1. asks Wikidata for every item in that category that has an English
 *      Wikipedia article (name + alternative names),
 *   2. counts its English Wikipedia page views over the last 60 days,
 *   3. sorts each answer into a tier by popularity, calibrated against the
 *      hand-written answers of that prompt (so "Labrador" stays Topsoil),
 *   4. writes src/generated-answers.json, which the game merges in.
 *
 * Hand-written answers always win, and generated answers are never the Core.
 * Downloads are cached in scripts/.cache so re-runs are quick.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { CURATED } from '../src/prompts';
import { keyOf } from '../src/match';
import type { AnswerTier } from '../src/tiers';

interface Source {
  /** SPARQL graph pattern binding ?item. */
  where: string;
  /** Minimum number of Wikipedia language editions (filters out junk and stubs). */
  minSitelinks?: number;
  /** Most answers to keep, most-linked first. */
  limit?: number;
  /** Labels matching this are dropped. */
  exclude?: RegExp;
  /** Removed from the end of names ("Ford Motor Company" -> "Ford"). */
  trim?: RegExp;
  /** People: also accept the surname alone ("Monet"). */
  surname?: boolean;
}

// Each key is a prompt id from src/prompts.ts.
const SOURCES: Record<string, Source> = {
  cheese: { where: '{ ?item wdt:P31 wd:Q10943 } UNION { ?item wdt:P279 wd:Q10943 }', minSitelinks: 2 },
  pasta: { where: '{ ?item wdt:P31 wd:Q178 } UNION { ?item wdt:P279 wd:Q178 }', minSitelinks: 2 },
  bread: { where: '{ ?item wdt:P31 wd:Q7802 } UNION { ?item wdt:P279 wd:Q7802 }', minSitelinks: 2 },
  soup: { where: '{ ?item wdt:P31 wd:Q41415 } UNION { ?item wdt:P279 wd:Q41415 }', minSitelinks: 2 },
  dog: { where: '?item wdt:P31 wd:Q39367 .', minSitelinks: 2 },
  capital: { where: '?country wdt:P31 wd:Q3624078 ; wdt:P36 ?item .', minSitelinks: 1 },
  island: { where: '?item wdt:P31 wd:Q23442 .', minSitelinks: 25 },
  river: { where: '?item wdt:P31 wd:Q4022 .', minSitelinks: 25 },
  mountain: { where: '?item wdt:P31 wd:Q8502 .', minSitelinks: 20 },
  desert: { where: '?item wdt:P31 wd:Q8514 .', minSitelinks: 3 },
  beatles: { where: '?item wdt:P175 wd:Q1299 ; wdt:P31 ?type . VALUES ?type { wd:Q7366 wd:Q134556 wd:Q105543609 }', minSitelinks: 1 },
  disney: { where: '?item wdt:P31 wd:Q202866 ; wdt:P272 ?studio . VALUES ?studio { wd:Q1047410 wd:Q127552 wd:Q191224 }', minSitelinks: 1 },
  boardgame: { where: '?item wdt:P31 wd:Q131436 .', minSitelinks: 4 },
  superhero: { where: '{ ?item wdt:P31 wd:Q188784 } UNION { ?item wdt:P106 wd:Q188784 }', minSitelinks: 3 },
  instrument: { where: '?item wdt:P279 ?parent . ?parent wdt:P279* wd:Q34379 .', minSitelinks: 4 },
  sport: { where: '{ ?item wdt:P31 wd:Q31629 } UNION { ?item wdt:P279 wd:Q349 } UNION { ?item wdt:P31 wd:Q349 }', minSitelinks: 4 },
  moon: { where: '?item wdt:P31/wdt:P279* wd:Q2537 .', minSitelinks: 3, exclude: /\d|\/|conspiracy|satellite/i },
  dinosaur: { where: '?item wdt:P105 wd:Q34740 ; wdt:P171+ wd:Q430 .', minSitelinks: 3 },
  gem: { where: '{ ?item wdt:P31 wd:Q83437 } UNION { ?item wdt:P279 wd:Q83437 }', minSitelinks: 2 },
  colour: { where: '?item wdt:P31 wd:Q1075 .', minSitelinks: 2 },
  job: { where: '?item wdt:P31 wd:Q28640 .', minSitelinks: 12 },
  hat: { where: '?item wdt:P279+ wd:Q80151 .', minSitelinks: 2 },
  cards: { where: '?item wdt:P31 wd:Q142714 .', minSitelinks: 3 },
  cocktail: { where: '{ ?item wdt:P31/wdt:P279* wd:Q134768 } UNION { ?item wdt:P279+ wd:Q134768 }', minSitelinks: 3 },
  catbreed: { where: '?item wdt:P31 wd:Q43577 .', minSitelinks: 3 },
  horse: { where: '?item wdt:P31 wd:Q1160573 .', minSitelinks: 4 },
  lake: { where: '?item wdt:P31 wd:Q23397 .', minSitelinks: 25 },
  volcano: { where: '{ ?item wdt:P31 wd:Q8072 } UNION { ?item wdt:P31 wd:Q169358 } UNION { ?item wdt:P31 wd:Q212057 }', minSitelinks: 15 },
  greekgod: { where: '?item wdt:P31 wd:Q22989102 .', minSitelinks: 5 },
  console: {
    where: '?item wdt:P279+ wd:Q8076 .',
    minSitelinks: 5,
    exclude: /\b(consoles?|generation|handheld|home video|clone|microconsole|fire tv|apple tv|chromecast|flipper|shield)\b/i,
  },
  // an art movement weeds out celebrities who also paint
  painter: { where: '?item wdt:P106 wd:Q1028181 ; wdt:P135 ?movement .', minSitelinks: 40, surname: true },
  constellation: { where: '?item wdt:P31 wd:Q8928 .', minSitelinks: 20 },
  proglang: { where: '?item wdt:P31 wd:Q9143 .', minSitelinks: 15 },
  scientist: {
    where: '?item wdt:P31 wd:Q5 . { ?item wdt:P106 wd:Q169470 } UNION { ?item wdt:P106 wd:Q593644 } UNION { ?item wdt:P106 wd:Q864503 } UNION { ?item wdt:P106 wd:Q11063 } UNION { ?item wdt:P106 wd:Q18805 } UNION { ?item wdt:P106 wd:Q901 }',
    minSitelinks: 80,
    surname: true,
  },
  carbrand: {
    where: '?item wdt:P31 wd:Q786820 .',
    minSitelinks: 15,
    trim: /,?\s+(motor company|motor corporation|automobiles?|automotive|cars|car company|group|holdings|ag|s\.?p\.?a\.?|gmbh|limited|ltd\.?|inc\.?|corporation)$/i,
    exclude: /stellantis|north america/i,
  },
};

const OUT = new URL('../src/generated-answers.json', import.meta.url);
const CACHE = new URL('./.cache/', import.meta.url);
const UA = 'StrataAnswerBuilder/1.0 (hobby word game; build-time script)';
const TIERS_BY_POPULARITY: AnswerTier[] = ['topsoil', 'clay', 'bedrock', 'magma'];

const args = process.argv.slice(2);
const FAST = args.includes('--fast');
const FRESH = args.includes('--fresh');
const only = args.filter((a) => !a.startsWith('--'));

// ---------------------------------------------------------------- downloads

async function cached<T>(name: string, fetcher: () => Promise<T>): Promise<T> {
  const file = new URL(createHash('sha1').update(name).digest('hex') + '.json', CACHE);
  if (!FRESH && existsSync(file)) return JSON.parse(await readFile(file, 'utf8')) as T;
  const value = await fetcher();
  await writeFile(file, JSON.stringify(value));
  return value;
}

async function getJson(url: string, init?: RequestInit, tries = 4): Promise<unknown> {
  for (let i = 0; ; i++) {
    let res: Response;
    try {
      res = await fetch(url, {
        ...init,
        headers: { 'User-Agent': UA, Accept: 'application/json', ...init?.headers },
        signal: AbortSignal.timeout(60_000),
      });
    } catch (err) {
      // network error or timeout: back off and retry
      if (i >= tries) throw err;
      await sleep(3000 * 2 ** i);
      continue;
    }
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    if (i >= tries || ![429, 500, 502, 503, 504].includes(res.status)) throw new Error(`${res.status} ${res.statusText} for ${url.slice(0, 120)}`);
    const retryAfter = Number(res.headers.get('retry-after')) * 1000;
    await sleep(retryAfter > 0 ? retryAfter : 3000 * 2 ** i);
  }
}

interface Item {
  id: string;
  label: string;
  title: string; // English Wikipedia article
  sitelinks: number;
  aliases: string[];
}

async function queryItems(src: Source): Promise<Item[]> {
  // 1. Which items, and how many Wikipedias cover each (a cheap query that rarely times out).
  const query = `SELECT DISTINCT ?item ?links WHERE { { ${src.where} } ?item wikibase:sitelinks ?links . FILTER(?links >= ${src.minSitelinks ?? 1}) }`;
  const data = (await cached(`sparql:${query}`, () =>
    getJson(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`, {
      headers: { Accept: 'application/sparql-results+json' },
    }),
  )) as { results: { bindings: Record<string, { value: string }>[] } };
  const links = new Map<string, number>();
  for (const b of data.results.bindings) links.set(b.item.value.split('/').pop()!, Number(b.links.value));
  const ids = [...links.keys()].sort((a, b) => links.get(b)! - links.get(a)!).slice(0, src.limit ?? 400);

  // 2. Names, alternative names and the English Wikipedia article, 50 items per request.
  const items: Item[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const params = new URLSearchParams({
      action: 'wbgetentities', format: 'json', ids: chunk.join('|'),
      props: 'labels|aliases|sitelinks', languages: 'en', sitefilter: 'enwiki', maxlag: '5',
    });
    const got = (await cached(`entities:${chunk.join('|')}`, async () => {
      const res = await getJson(`https://www.wikidata.org/w/api.php?${params}`);
      await sleep(200);
      return res;
    })) as { entities: Record<string, WdEntity> };
    for (const id of chunk) {
      const e = got.entities[id];
      const label = e?.labels?.en?.value;
      const title = e?.sitelinks?.enwiki?.title;
      if (!label || !title) continue;
      items.push({ id, label, title, sitelinks: links.get(id)!, aliases: (e.aliases?.en ?? []).map((a) => a.value) });
    }
    process.stdout.write('.');
  }
  return items;
}

interface WdEntity {
  labels?: { en?: { value: string } };
  aliases?: { en?: { value: string }[] };
  sitelinks?: { enwiki?: { title: string } };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface PageviewsResponse {
  continue?: Record<string, string>;
  query?: {
    normalized?: { from: string; to: string }[];
    pages?: { title: string; pageviews?: Record<string, number | null> }[];
  };
}

/**
 * English Wikipedia views over the last 60 days for many articles, 50 per
 * request (one polite request at a time). Returns views in the order given.
 */
async function pageViews(titles: string[]): Promise<number[]> {
  const month = new Date().toISOString().slice(0, 7);
  const views = new Map<string, number>();
  for (let i = 0; i < titles.length; i += 50) {
    const chunk = titles.slice(i, i + 50);
    const got = await cached(`pv60:${month}:${chunk.join('|')}`, async () => {
      const out: Record<string, number> = {};
      const rename = new Map<string, string>();
      let cont: Record<string, string> = {};
      let rounds = 0;
      do {
        const params = new URLSearchParams({
          action: 'query', format: 'json', formatversion: '2', prop: 'pageviews', pvipdays: '60',
          titles: chunk.join('|'), maxlag: '5', ...cont,
        });
        const data = (await getJson(`https://en.wikipedia.org/w/api.php?${params}`)) as PageviewsResponse;
        for (const n of data.query?.normalized ?? []) rename.set(n.to, n.from);
        for (const p of data.query?.pages ?? []) {
          if (!p.pageviews) continue;
          const sum = Object.values(p.pageviews).reduce<number>((s, v) => s + (v ?? 0), 0);
          const key = rename.get(p.title) ?? p.title;
          out[key] = (out[key] ?? 0) + sum;
        }
        cont = data.continue ?? {};
        await sleep(250);
      } while (cont.pvipcontinue && ++rounds < 10);
      return out;
    });
    for (const [t, v] of Object.entries(got)) views.set(t, v);
  }
  return titles.map((t) => views.get(t) ?? 0);
}

// ---------------------------------------------------------------- cleaning

/** "Cheddar cheese (food)" -> "Cheddar cheese"; drops names that make poor answers. */
function cleanName(name: string, src: Source): string | null {
  let n = name.replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+/g, ' ').trim();
  if (src.trim) n = n.replace(src.trim, '').trim();
  if (n.length < 3 || n.length > 40) return null;
  if (/^Q\d+$/.test(n) || /^(list|category|template)\b/i.test(n)) return null;
  if (src.exclude?.test(n)) return null;
  return n;
}

/** Capitalise like a title if Wikidata gave it in lower case ("scotch bonnet"). */
function display(name: string): string {
  return name === name.toLowerCase() ? name.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : name;
}

// ---------------------------------------------------------------- tiers

interface Scored {
  text: string;
  aliases: string[];
  score: number; // popularity: page views, or sitelinks in --fast mode
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/**
 * Popularity cut-offs (log scale) between tiers. Uses the hand-written answers
 * the item list overlaps with when there are enough of them; otherwise falls
 * back to fixed shares of the list (5% / 15% / 30% / rest).
 */
function cutoffs(all: Scored[], calibration: { tier: AnswerTier; score: number }[]): { bounds: number[]; how: string } {
  const log = (x: number) => Math.log10(x + 1);
  const meds = TIERS_BY_POPULARITY.map((t) => {
    const xs = calibration.filter((c) => c.tier === t || (t === 'magma' && c.tier === 'core')).map((c) => log(c.score));
    return xs.length >= 2 ? median(xs) : null;
  });
  const known = meds.map((m, i) => [i, m] as const).filter(([, m]) => m !== null) as [number, number][];
  const monotonic = known.every(([, m], i) => i === 0 || m < known[i - 1][1]);
  if (known.length >= 3 && monotonic) {
    // interpolate any missing tier, then cut halfway between neighbouring medians
    const full = meds.map((m, i) => {
      if (m !== null) return m;
      const before = known.filter(([j]) => j < i).pop();
      const after = known.find(([j]) => j > i);
      if (before && after) return before[1] + ((after[1] - before[1]) * (i - before[0])) / (after[0] - before[0]);
      if (before) return before[1] - 0.6 * (i - before[0]);
      return after![1] + 0.6 * (after![0] - i);
    });
    return { bounds: [0, 1, 2].map((i) => (full[i] + full[i + 1]) / 2), how: `calibrated on ${calibration.length} hand-written answers` };
  }
  const sorted = all.map((a) => log(a.score)).sort((a, b) => b - a);
  const at = (share: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;
  return { bounds: [at(0.05), at(0.2), at(0.5)], how: 'fixed shares (not enough hand-written answers to calibrate)' };
}

function tierFor(score: number, bounds: number[]): AnswerTier {
  const l = Math.log10(score + 1);
  if (l >= bounds[0]) return 'topsoil';
  if (l >= bounds[1]) return 'clay';
  if (l >= bounds[2]) return 'bedrock';
  return 'magma';
}

// ---------------------------------------------------------------- main

async function build(id: string, src: Source) {
  const prompt = CURATED.find((p) => p.id === id);
  if (!prompt) throw new Error(`No prompt with id "${id}" in src/prompts.ts`);
  const items = await queryItems(src);
  const scores = FAST ? items.map((i) => i.sitelinks) : await pageViews(items.map((i) => i.title));

  // curated spellings -> tier, to calibrate and to avoid duplicates
  const curatedTier = new Map<string, AnswerTier>();
  for (const a of prompt.answers) for (const al of a.aliases) curatedTier.set(keyOf(al, prompt.strip), a.tier);

  const all: Scored[] = [];
  const calibration: { tier: AnswerTier; score: number }[] = [];
  items.forEach((item, i) => {
    const text = cleanName(item.label, src);
    if (!text) return;
    const aliases = [text, ...item.aliases.map((a) => cleanName(a, src)).filter((a): a is string => !!a && a.length >= 4)];
    const last = text.split(' ').pop()!;
    if (src.surname && text.includes(' ') && last.length >= 4 && /^\p{Lu}/u.test(last)) aliases.push(last);
    const unique = [...new Map(aliases.map((a) => [keyOf(a, prompt.strip), a])).values()];
    const hit = unique.map((a) => curatedTier.get(keyOf(a, prompt.strip))).find(Boolean);
    if (hit) calibration.push({ tier: hit, score: scores[i] });
    all.push({ text: display(text), aliases: unique.map(display), score: scores[i] });
  });

  const { bounds, how } = cutoffs(all, calibration);
  const answers = all
    .sort((a, b) => b.score - a.score)
    .map((a) => ({ text: a.text, aliases: a.aliases, tier: tierFor(a.score, bounds), views: a.score }));
  const counts = TIERS_BY_POPULARITY.map((t) => `${t} ${answers.filter((a) => a.tier === t).length}`).join(', ');
  console.log(` ${String(items.length).padStart(4)} items · ${counts} · ${how}`);
  // bounds + metric let the game grade answers it looks up live (src/lookup.ts) on the same scale
  return { source: src.where, bounds: bounds.map((b) => +b.toFixed(3)), metric: FAST ? 'sitelinks' : 'views', exclude: src.exclude?.source, trim: src.trim?.source, answers };
}

async function save(prompts: Record<string, unknown>) {
  await writeFile(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), prompts }, null, 0) + '\n');
}

async function main() {
  await mkdir(CACHE, { recursive: true });
  const existing = existsSync(OUT) ? (JSON.parse(await readFile(OUT, 'utf8')) as { prompts: Record<string, unknown> }) : { prompts: {} };
  const ids = only.length ? only : Object.keys(SOURCES);
  console.log(`Building answers for ${ids.length} prompt(s)${FAST ? ' (fast mode: ranking by Wikipedia language count)' : ''}…`);
  const prompts: Record<string, unknown> = { ...existing.prompts };
  for (const id of ids) {
    const src = SOURCES[id];
    if (!src) {
      console.warn(`  ${id}: no source defined in SOURCES, skipped`);
      continue;
    }
    process.stdout.write(`  ${id.padEnd(11)}`);
    try {
      prompts[id] = await build(id, src);
      await save(prompts); // after every prompt, so an interrupted run keeps its progress
    } catch (err) {
      console.warn(` failed (${(err as Error).message}); keeping the previous answers`);
    }
  }
  await writeFile(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), prompts }, null, 0) + '\n');
  console.log(`Wrote ${OUT.pathname}`);
}

main().then(() => process.exit(0));
