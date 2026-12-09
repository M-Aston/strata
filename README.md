# Strata — The Daily Dig

A daily word game: 7 prompts, 25 seconds each. The rarer your answer, the deeper your drill sinks through the earth.

| Tier    | Points | Depth   |
| ------- | ------ | ------- |
| Core    | +100   | 1,000 m (one answer per prompt) |
| Magma   | +85    | 850 m   |
| Bedrock | +60    | 600 m   |
| Clay    | +30    | 300 m   |
| Topsoil | +10    | 100 m   |

## Run it

```powershell
npm install
npm run dev
```

`npm run build` writes a static site to `dist/` that can be hosted anywhere.

## Stack

- **Vite + TypeScript** for the build.
- **PixiJS 8** (WebGL/WebGPU) draws the world: sky, strata, drill, particles and depth markers. Static rock layers are built once as GPU geometry; only the drill, particles and a few glowing effects change each frame.
- **Plain DOM + CSS** for the interface (HUD, prompt card, results, dialogs), so text stays crisp and accessible.
- **Web Audio** synthesises every sound effect, so there are no audio files to load.

## Code map

| File | What it does |
| ---- | ------------ |
| `src/prompts.ts` | The hand-written prompt bank. Answers are split by `|`, aliases by `/`. |
| `src/custom-prompts.ts` | Your own prompts. |
| `src/bank.ts` | Merges `generated-answers.json` (from `scripts/build-answers.ts`) into the prompts. |
| `src/lookup.ts` | Live Wikidata/Wikipedia check for answers that aren't on the lists. |
| `src/match.ts` | Answer matching: ignores case, accents, plurals and filler words, and forgives small typos. |
| `src/tiers.ts` | Score bands, colours, flavour text and the world's rock layers. |
| `src/daily.ts` | Dig numbers and the seeded daily prompt order (no repeats within a cycle). |
| `src/scene.ts` | The PixiJS world and drill animation. |
| `src/game.ts` | Game flow and all UI screens. |
| `src/storage.ts` | Settings, streaks and stats in `localStorage`. |
| `src/audio.ts` | Synthesised sound effects. |

## Adding prompts

Put your own prompts in **`src/custom-prompts.ts`**. The file explains the format and has a commented-out example. Each prompt needs exactly one `core` answer; list as many valid answers as you can in the other tiers. Alternative spellings go in one string, split by `/`. Your prompts join the daily rotation, and any without a `pack` get their own "Your prompts" themed pack. Adding prompts changes the order of future daily digs.

When a player's answer isn't an exact match, the game suggests the closest answer ("Auto-correct to Batman?") and only digs once the player confirms. An answer that isn't listed at all is rejected, and the player tries again while the clock runs.

The tier an answer lands in is a hand-made estimate of how rare it is. With real player data you could re-tier answers by how often people actually give them.

## Expanding the answer lists

Many prompts also accept hundreds of answers pulled from Wikidata (every dog breed, every river with a Wikipedia article, …). The tier of each comes from how many people read its English Wikipedia article in the last 60 days. Popular pages are Topsoil, obscure ones Magma. The cut-offs are calibrated against the hand-written answers of the same prompt, so "Labrador" stays Topsoil.

```powershell
npm run answers                  # rebuild every prompt with a source
npm run answers -- dog cheese    # just these prompts
npm run answers -- --fast        # skip page views; rank by number of Wikipedias
npm run answers -- --fresh       # ignore the download cache
```

- This runs on your machine and needs no API keys.
- The result is saved to `src/generated-answers.json` and bundled into the game. Re-run it now and then; commit the JSON.
- Hand-written answers always win over generated ones, and generated answers are never the Core.
- To add a source for another prompt, add an entry to `SOURCES` in `scripts/build-answers.ts`. Each entry is a Wikidata pattern that binds `?item`, plus a minimum number of Wikipedia language editions to filter out obscure junk.

### Live check for anything not on the lists

When a player types an answer that isn't on the lists, the game looks it up while they play (`src/lookup.ts`):

1. It searches Wikidata for the name, and asks whether that item fits the prompt's category (the same pattern the builder uses, so "Mercury" counts as a car brand only on the car prompt).
2. It grades the item by English Wikipedia page views over the last 60 days, using that prompt's tier cut-offs saved in `generated-answers.json`. An obscure real answer lands in Magma; a famous one in Topsoil.
3. A close-but-not-exact name ("Lagoto Romagnolo") is offered as an auto-correct first, like any other typo.

The clock pauses during the check (usually under a second). Results are cached in the player's browser. It needs no keys or server: Wikidata and Wikipedia allow these requests straight from the page. Prompts without a Wikidata source (your custom prompts, "something you pack for a holiday") stay list-only, and offline players just get the lists.

## Share it with friends

The game is a static site: no server, no database, no keys. Any static host works.

**GitHub Pages (free, updates on every push).** The workflow is already in `.github/workflows/deploy.yml`.

1. Create a repository on GitHub and push this folder to its `main` branch.
2. In the repository, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. The next push, or **Actions → Deploy to GitHub Pages → Run workflow**, publishes it to `https://<your-username>.github.io/<repo-name>/`.

**Netlify Drop (no account setup, no git).** Run `npm run build`, then drag the `dist` folder onto <https://app.netlify.com/drop>.

Scores and streaks live in each player's own browser (`localStorage`), so everyone gets their own stats. Everyone sees the same daily dig, because the daily prompts come from the date.
