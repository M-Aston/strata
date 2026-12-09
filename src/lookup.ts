/**
 * Live answer check: when a player's answer isn't in the lists, ask Wikidata
 * whether it's a real thing of the right kind (a real dog breed, a real lake…)
 * and grade it by its English Wikipedia page views, on the same scale the
 * answer builder used for that prompt (scripts/build-answers.ts).
 *
 * Runs in the player's browser. No API keys: Wikidata and Wikipedia allow
 * anonymous requests from web pages (`origin=*`). Only prompts the builder has
 * a Wikidata source for can be checked; results are cached in localStorage.
 */
import { GENERATED, type GeneratedPrompt } from './bank';
import { allowance, keyOf, levenshtein, wordsOf } from './match';
import type { Prompt } from './prompts';
import type { AnswerTier } from './tiers';

export interface LookupResult {
  /** Name as Wikidata gives it, e.g. "Lagotto Romagnolo". */
  text: string;
  tier: AnswerTier;
  /** false: the name differs a little from what was typed; ask the player first. */
  exact: boolean;
}

interface Candidate {
  id: string;
  label: string;
  matched: string;
  exact: boolean;
}

const CACHE_KEY = 'strata:lookup:v1';
const FOUND_TTL = 30 * 86_400_000;
const MISSING_TTL = 86_400_000;
const REQUEST_MS = 5000;
/** The query service is the slowest of the three; give it longer. */
const SPARQL_MS = 8000;

function sourceFor(prompt: Prompt): GeneratedPrompt | null {
  const src = GENERATED.prompts[prompt.id];
  return src?.source && src.bounds?.length === 3 ? src : null;
}

/** Whether this prompt has a Wikidata category to check answers against. */
export function canLookUp(prompt: Prompt): boolean {
  return sourceFor(prompt) !== null && typeof fetch === 'function' && navigator.onLine !== false;
}

// ---------------------------------------------------------------- cache

type CacheEntry = { at: number; result: LookupResult | null };

function readCache(): Record<string, CacheEntry> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, CacheEntry>;
  } catch {
    return {};
  }
}

function cacheGet(id: string): CacheEntry | undefined {
  const hit = readCache()[id];
  if (!hit) return undefined;
  const ttl = hit.result ? FOUND_TTL : MISSING_TTL;
  return Date.now() - hit.at < ttl ? hit : undefined;
}

function cachePut(id: string, result: LookupResult | null): void {
  try {
    const all = readCache();
    all[id] = { at: Date.now(), result };
    const entries = Object.entries(all);
    // keep the newest 500 so localStorage stays small
    const kept = entries.length > 500 ? entries.sort((a, b) => b[1].at - a[1].at).slice(0, 500) : entries;
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    /* storage full or disabled: fine, just no cache */
  }
}

// ---------------------------------------------------------------- requests

async function getJson<T>(url: string, ms = REQUEST_MS): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

interface SearchResponse {
  search?: { id: string; label?: string; match?: { text: string } }[];
}

async function searchWikidata(text: string): Promise<SearchResponse['search']> {
  const params = new URLSearchParams({
    action: 'wbsearchentities', search: text, language: 'en', uselang: 'en',
    type: 'item', limit: '12', format: 'json', origin: '*',
  });
  return (await getJson<SearchResponse>(`https://www.wikidata.org/w/api.php?${params}`)).search ?? [];
}

interface SparqlResponse {
  results: { bindings: Record<string, { value: string }>[] };
}

/** Which of these items fit the prompt's category, with sitelink counts and English article titles. */
async function inCategory(ids: string[], where: string): Promise<Map<string, { links: number; title?: string }>> {
  const query = `SELECT ?item ?links ?title WHERE {
  VALUES ?item { ${ids.map((id) => `wd:${id}`).join(' ')} }
  { ${where} }
  ?item wikibase:sitelinks ?links .
  OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title . }
}`;
  const data = await getJson<SparqlResponse>(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`, SPARQL_MS);
  const out = new Map<string, { links: number; title?: string }>();
  for (const b of data.results.bindings) {
    out.set(b.item.value.split('/').pop()!, { links: Number(b.links.value), title: b.title?.value });
  }
  return out;
}

interface PageviewsResponse {
  query?: { pages?: { pageviews?: Record<string, number | null> }[] };
}

/** English Wikipedia views over the last 60 days, the same window the builder uses. */
async function pageViews(title: string): Promise<number> {
  const params = new URLSearchParams({
    action: 'query', prop: 'pageviews', pvipdays: '60', titles: title,
    format: 'json', formatversion: '2', origin: '*',
  });
  const data = await getJson<PageviewsResponse>(`https://en.wikipedia.org/w/api.php?${params}`);
  const views = data.query?.pages?.[0]?.pageviews ?? {};
  return Object.values(views).reduce<number>((sum, v) => sum + (v ?? 0), 0);
}

// ---------------------------------------------------------------- matching

function cleanName(name: string, src: GeneratedPrompt): string {
  let n = name.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (src.trim) n = n.replace(new RegExp(src.trim, 'i'), '').trim();
  return n === n.toLowerCase() ? n.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : n;
}

function tierFor(score: number, bounds: number[]): AnswerTier {
  const l = Math.log10(score + 1);
  if (l >= bounds[0]) return 'topsoil';
  if (l >= bounds[1]) return 'clay';
  if (l >= bounds[2]) return 'bedrock';
  return 'magma';
}

/** Search hits whose name (or an alternative name) is what the player typed, or a near miss. */
function candidates(hits: NonNullable<SearchResponse['search']>, key: string, prompt: Prompt, src: GeneratedPrompt): Candidate[] {
  const out: Candidate[] = [];
  const exclude = src.exclude ? new RegExp(src.exclude, 'i') : null;
  for (const h of hits) {
    if (!h.label || exclude?.test(h.label)) continue;
    let best: Candidate | null = null;
    for (const name of [h.match?.text, h.label]) {
      if (!name) continue;
      const k = keyOf(cleanName(name, src), prompt.strip);
      if (k === key) {
        best = { id: h.id, label: h.label, matched: name, exact: true };
        break;
      }
      const max = allowance(Math.min(k.length, key.length));
      if (!best && max > 0 && k[0] === key[0] && levenshtein(k, key, max) <= max) {
        best = { id: h.id, label: h.label, matched: name, exact: false };
      }
    }
    if (best) out.push(best);
  }
  // exact names first, otherwise keep Wikidata's relevance order
  return out.sort((a, b) => Number(b.exact) - Number(a.exact));
}

/**
 * Look an answer up. Resolves to null when it isn't a known thing of the right
 * kind; rejects when Wikipedia can't be reached (offline, timeout).
 */
export async function lookUp(prompt: Prompt, typed: string): Promise<LookupResult | null> {
  const src = sourceFor(prompt);
  const key = keyOf(typed, prompt.strip);
  if (!src || key.length < 3) return null;
  const cacheId = `${prompt.id}|${key}`;
  const cached = cacheGet(cacheId);
  if (cached) return cached.result;

  // search what they typed, and without filler words ("beagle dog" -> "beagle")
  const plain = typed.trim();
  const stripped = wordsOf(typed, prompt.strip).join(' ');
  const queries = stripped && keyOf(stripped) !== keyOf(plain) ? [plain, stripped] : [plain];
  const searches = await Promise.all(queries.map(searchWikidata));
  const byId = new Map<string, NonNullable<SearchResponse['search']>[number]>();
  for (const h of searches.flat()) if (h && !byId.has(h.id)) byId.set(h.id, h);
  const hits = [...byId.values()];

  const found = candidates(hits, key, prompt, src).slice(0, 8);
  let result: LookupResult | null = null;
  if (found.length) {
    const fits = await inCategory(found.map((c) => c.id), src.source);
    const pick = found.find((c) => fits.has(c.id));
    if (pick) {
      const info = fits.get(pick.id)!;
      const score = src.metric === 'sitelinks' ? info.links : info.title ? await pageViews(info.title) : 0;
      result = { text: cleanName(pick.label, src), tier: tierFor(score, src.bounds!), exact: pick.exact };
    }
  }
  cachePut(cacheId, result);
  return result;
}
