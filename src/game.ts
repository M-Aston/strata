import { Scene } from './scene';
import { PROMPTS, CATEGORIES } from './bank';
import type { Answer, Prompt } from './prompts';
import { forgetKeys, keyOf, matchAnswer } from './match';
import { canLookUp, lookUp, type LookupResult } from './lookup';
import { TIERS, METERS_PER_POINT, pick, stratumAt, TIER_ORDER, type ResultTier } from './tiers';
import { digNumber, promptsForDig, randomPrompts, msUntilNextDig, dateForDig, PROMPTS_PER_DIG } from './daily';
import { store, liveStreak, type DigRecord, type RoundRecord } from './storage';
import { sfx, setSoundEnabled, unlockAudio } from './audio';

const ROUND_SECONDS = 25;
const COUNTDOWN_STEPS = 3;

type RunKind = 'daily' | 'archive' | 'pack' | 'free';
type Phase = 'title' | 'countdown' | 'answering' | 'digging' | 'reveal' | 'results';

interface Run {
  kind: RunKind;
  dig: number;
  label: string;
  prompts: Prompt[];
  index: number;
  score: number;
  rounds: RoundRecord[];
}

const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const ICON = {
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  sound: svg('<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>'),
  mute: svg('<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
  gear: svg('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'),
  stats: svg('<path d="M5 20v-7M12 20V5M19 20v-10"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  down: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v14M5 12l7 7 7-7" stroke="currentColor" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

const fmt = (n: number) => Math.round(n).toLocaleString();

function fmtClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h, m, sec].map((v) => String(v).padStart(2, '0')).join(':');
}

const chipStyle = (t: ResultTier) => `background:${TIERS[t].color};color:${TIERS[t].ink}`;

export class Game {
  private phase: Phase = 'title';
  private run: Run | null = null;
  private roundEnds = 0;
  private timerRaf = 0;
  private lastSecond = -1;
  private hudRaf = 0;
  private clockTimer = 0;
  private shownSecs = -1;
  /** An auto-correct guess waiting for the player to confirm. */
  private pending: { typed: string; answer: Answer } | null = null;
  /** Seconds left on the clock while it's paused for a Wikipedia check; null when running. */
  private frozenLeft: number | null = null;
  private readonly today = digNumber();

  private $ = <T extends HTMLElement = HTMLElement>(sel: string) => this.root.querySelector(sel) as T;

  private scene: Scene;
  private root: HTMLElement;

  constructor(scene: Scene, root: HTMLElement) {
    this.scene = scene;
    this.root = root;
    this.render();
    this.applySettings();
    this.showTitle();
  }

  // ------------------------------------------------------------ skeleton

  private render(): void {
    this.root.innerHTML = `
      <div class="corner left">
        <button class="icon-btn" id="btn-menu" aria-label="Menu">${ICON.menu}</button>
      </div>
      <div class="corner right">
        <button class="icon-btn" id="btn-sound" aria-label="Sound on" aria-pressed="true">${ICON.sound}</button>
        <button class="icon-btn" id="btn-settings" aria-label="Settings">${ICON.gear}</button>
        <button class="icon-btn" id="btn-stats" aria-label="Statistics">${ICON.stats}</button>
      </div>

      <div class="hud" id="hud" hidden>
        <div class="hud-box"><div class="eyebrow">Depth</div><div class="hud-value depth" id="hud-depth">0 m</div></div>
        <div class="pips-wrap"><div class="pips" id="pips"></div><div class="pips-label" id="pips-label"></div></div>
        <div class="hud-box right"><div class="eyebrow">Score</div><div class="hud-value" id="hud-score">0</div></div>
      </div>

      <section class="title-logo" id="title-logo">
        <h1>STRATA</h1>
        <div class="sub">THE DAILY DIG</div>
        <div class="tag">${PROMPTS_PER_DIG} prompts · ${ROUND_SECONDS} seconds each · rarer answers dig deeper</div>
      </section>

      <section class="title-panel panel" id="title-panel">
        <button class="btn-primary" id="btn-start"><span id="start-label">START DIGGING</span>${ICON.down}</button>
        <p class="title-note" id="title-note" hidden></p>
        <div class="title-meta">
          <div class="eyebrow" id="title-dig"></div>
          <div class="modes">
            <button class="btn-quiet" id="btn-archive">Archive</button>
            <button class="btn-quiet" id="btn-packs">Themed packs</button>
            <button class="btn-quiet" id="btn-free">Free dig</button>
          </div>
        </div>
        <button class="btn-quiet" id="btn-how" style="align-self:flex-start">How to play</button>
      </section>

      <section class="prompt-card panel" id="prompt" hidden>
        <div class="eyebrow" id="p-eyebrow"></div>
        <h2 id="p-q"></h2>
        <div class="timer" id="p-timer">
          <div class="timer-row eyebrow"><span>Time</span><b id="p-secs">${ROUND_SECONDS}s</b></div>
          <div class="timer-track"><div class="timer-fill" id="p-fill"></div></div>
        </div>
        <form class="answer-row" id="p-form" autocomplete="off">
          <label class="eyebrow">Your answer
            <input id="p-input" type="text" maxlength="60" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" />
          </label>
          <button class="btn-primary" type="submit" id="p-dig">DIG</button>
        </form>
        <p class="prompt-hint" id="p-hint" aria-live="polite"></p>
      </section>

      <div class="pill" id="pill" hidden aria-live="polite"></div>
      <div class="ladder" id="ladder" hidden aria-hidden="true"><div class="ladder-tier" id="ladder-tier"></div></div>
      <section class="reveal" id="reveal" hidden aria-live="polite"></section>
      <section class="results panel" id="results" hidden></section>

      <dialog id="dlg" aria-labelledby="dlg-title"><div class="dialog-body" id="dlg-body"></div></dialog>
    `;

    this.$('#btn-start').addEventListener('click', () => this.onStart());
    this.$('#btn-free').addEventListener('click', () => this.startFree());
    this.$('#btn-archive').addEventListener('click', () => this.openArchive());
    this.$('#btn-packs').addEventListener('click', () => this.openPacks());
    this.$('#btn-how').addEventListener('click', () => this.openHowTo());
    this.$('#btn-menu').addEventListener('click', () => this.openMenu());
    this.$('#btn-stats').addEventListener('click', () => this.openStats());
    this.$('#btn-settings').addEventListener('click', () => this.openSettings());
    this.$('#btn-sound').addEventListener('click', () => {
      store.setSetting('sound', !store.settings.sound);
      this.applySettings();
      sfx.click();
    });
    this.$('#p-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.submit();
    });
    this.$('#p-input').addEventListener('input', () => this.onInput());
    // first interaction unlocks Web Audio
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
  }

  private applySettings(): void {
    const { sound, motion } = store.settings;
    setSoundEnabled(sound);
    this.scene.setMotion(motion);
    document.documentElement.classList.toggle('reduce-motion', !motion);
    const btn = this.$('#btn-sound');
    btn.innerHTML = sound ? ICON.sound : ICON.mute;
    btn.setAttribute('aria-label', sound ? 'Sound on' : 'Sound off');
    btn.setAttribute('aria-pressed', String(sound));
  }

  private show(ids: string[]): void {
    for (const id of ['#title-logo', '#title-panel', '#hud', '#prompt', '#pill', '#ladder', '#reveal', '#results']) {
      this.$(id).hidden = !ids.includes(id);
    }
    const inRun = this.phase !== 'title' && this.phase !== 'results';
    this.root.classList.toggle('in-run', inRun);
    this.$('#btn-menu').hidden = inRun;
    this.$('#btn-settings').hidden = inRun;
    this.$('#btn-stats').hidden = inRun;
  }

  // ------------------------------------------------------------ title

  private showTitle(): void {
    this.phase = 'title';
    this.run = null;
    window.clearInterval(this.clockTimer);
    this.scene.setMode('title');
    void this.scene.retract();
    this.show(['#title-logo', '#title-panel']);
    const done = store.dig(this.today);
    this.$('#title-dig').textContent = `Dig #${this.today} · Streak ${liveStreak(this.today)}`;
    this.$('#start-label').textContent = done ? "TODAY'S RESULTS" : 'START DIGGING';
    const note = this.$('#title-note');
    note.hidden = !done;
    if (done) {
      const tick = () => {
        note.innerHTML = `You dug ${fmt(done.depth)} m today for ${done.score} points. Next dig in <b>${fmtClock(msUntilNextDig())}</b>.`;
      };
      tick();
      this.clockTimer = window.setInterval(tick, 1000);
    }
  }

  private onStart(): void {
    unlockAudio();
    sfx.click();
    const done = store.dig(this.today);
    if (done) {
      this.showResults(done, 'daily', `Dig #${this.today}`);
      return;
    }
    this.startRun('daily', this.today, `Dig #${this.today}`, promptsForDig(this.today));
  }

  private startFree(): void {
    this.closeDialog();
    unlockAudio();
    sfx.click();
    this.startRun('free', 0, 'Free dig', randomPrompts());
  }

  // ------------------------------------------------------------ run

  private startRun(kind: RunKind, dig: number, label: string, prompts: Prompt[]): void {
    this.closeDialog();
    window.clearInterval(this.clockTimer);
    this.scene.reset();
    this.scene.setMode('play');
    this.run = { kind, dig, label, prompts, index: 0, score: 0, rounds: [] };
    this.$('#hud-depth').textContent = '0 m';
    this.$('#hud-score').textContent = '0';
    this.beginPrompt();
  }

  private renderPips(): void {
    const run = this.run!;
    this.$('#pips').innerHTML = run.prompts
      .map((_, i) => {
        const r = run.rounds[i];
        if (r) return `<span class="pip" style="background:${TIERS[r.tier].color}"></span>`;
        return `<span class="pip${i === run.index ? ' current' : ''}"></span>`;
      })
      .join('');
    this.$('#pips-label').textContent = `PROMPT ${Math.min(run.index + 1, run.prompts.length)} OF ${run.prompts.length}`;
  }

  private beginPrompt(): void {
    const run = this.run!;
    const prompt = run.prompts[run.index];
    this.phase = 'countdown';
    this.show(['#hud', '#prompt', '#pill']);
    this.renderPips();

    this.$('#p-eyebrow').textContent = `${run.label} · Prompt ${run.index + 1} of ${run.prompts.length}`;
    this.$('#p-q').textContent = prompt.q;
    const input = this.$<HTMLInputElement>('#p-input');
    input.value = '';
    input.disabled = true;
    this.pending = null;
    this.frozenLeft = null;
    this.shownSecs = -1;
    this.scene.setActivity('idle');
    this.$<HTMLButtonElement>('#p-dig').disabled = true;
    this.setHint('Rarer answers dig deeper. One answer counts, so make it count.');
    this.setTimer(1, ROUND_SECONDS);
    // restart the card's entrance animation
    const card = this.$('#prompt');
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = '';

    let n = COUNTDOWN_STEPS;
    const pill = this.$('#pill');
    const step = () => {
      if (this.phase !== 'countdown') return;
      if (n === 0) {
        pill.hidden = true;
        this.startAnswering();
        return;
      }
      pill.innerHTML = `warming up the drill · clock starts in<b>${n}</b>`;
      sfx.countdown(false);
      n -= 1;
      window.setTimeout(step, store.settings.motion ? 700 : 500);
    };
    step();
  }

  private startAnswering(): void {
    this.phase = 'answering';
    sfx.countdown(true);
    const input = this.$<HTMLInputElement>('#p-input');
    input.disabled = false;
    this.$<HTMLButtonElement>('#p-dig').disabled = false;
    input.focus();
    this.roundEnds = performance.now() + ROUND_SECONDS * 1000;
    this.lastSecond = ROUND_SECONDS;
    const loop = () => {
      if (this.phase !== 'answering') return;
      if (this.frozenLeft !== null) {
        // paused while checking Wikipedia: keep pushing the deadline back
        this.roundEnds = performance.now() + this.frozenLeft;
        this.timerRaf = requestAnimationFrame(loop);
        return;
      }
      const left = (this.roundEnds - performance.now()) / 1000;
      if (left <= 0) {
        this.setTimer(0, 0);
        this.resolve(null, '');
        return;
      }
      const secs = Math.ceil(left);
      this.setTimer(left / ROUND_SECONDS, secs);
      if (secs !== this.lastSecond) {
        this.lastSecond = secs;
        if (secs <= 5) sfx.tick(secs <= 3);
      }
      this.timerRaf = requestAnimationFrame(loop);
    };
    this.timerRaf = requestAnimationFrame(loop);
  }

  /** Runs every frame while answering, so it only touches the DOM when something changes. */
  private setTimer(frac: number, secs: number): void {
    this.$('#p-fill').style.transform = `scaleX(${Math.max(0, Math.min(1, frac)).toFixed(3)})`;
    if (secs === this.shownSecs) return;
    this.shownSecs = secs;
    this.$('#p-secs').textContent = `${secs}s`;
    this.$('#p-timer').classList.toggle('urgent', secs <= 5 && this.phase === 'answering');
  }

  private setHint(text: string, bad = false): void {
    const hint = this.$('#p-hint');
    hint.textContent = text;
    hint.classList.toggle('bad', bad);
    hint.classList.remove('suggest', 'checking');
  }

  private showSuggestion(typed: string, answer: Answer): void {
    this.pending = { typed, answer };
    const hint = this.$('#p-hint');
    hint.classList.remove('bad');
    hint.classList.add('suggest');
    hint.textContent = '';
    const text = document.createElement('span');
    text.append('Auto-correct to ');
    const b = document.createElement('b');
    b.textContent = answer.text;
    text.append(b, '? Press Enter again to dig with it, or change your answer.');
    const yes = document.createElement('button');
    yes.type = 'button';
    yes.className = 'btn-quiet suggest-btn';
    yes.textContent = `Dig “${answer.text}”`;
    yes.addEventListener('click', () => this.submit());
    hint.append(text, yes);
    sfx.tick(false);
  }

  private async submit(): Promise<void> {
    if (this.phase !== 'answering' || this.frozenLeft !== null) return;
    const input = this.$<HTMLInputElement>('#p-input');
    const typed = input.value.trim();
    if (!typed) return;
    const prompt = this.run!.prompts[this.run!.index];
    if (this.pending && this.pending.typed === typed) {
      const answer = this.adopt(prompt, this.pending.answer);
      this.pending = null;
      this.resolve(answer, typed);
      return;
    }
    const match = matchAnswer(prompt, typed);
    if (match?.exact) {
      this.resolve(match.answer, typed);
      return;
    }

    // Not on the lists as typed: ask Wikipedia before rejecting it or guessing a typo.
    let checked: LookupResult | null | 'offline' | 'skipped' = 'skipped';
    if (canLookUp(prompt)) {
      const live = await this.checkLive(prompt, typed);
      if (live === 'stale') return;
      checked = live;
      if (live && live !== 'offline' && (live.exact || !match)) {
        const answer: Answer = { text: live.text, aliases: [live.text, typed], tier: live.tier };
        if (live.exact) this.resolve(this.adopt(prompt, answer), typed);
        else this.showSuggestion(typed, answer);
        return;
      }
    }

    if (match) {
      this.showSuggestion(typed, match.answer);
      input.focus();
      return;
    }
    this.pending = null;
    sfx.nope();
    const why =
      checked === 'offline'
        ? `"${typed}" isn't in the rock records (and Wikipedia couldn't be reached to check). Try another answer.`
        : checked === 'skipped'
          ? `"${typed}" isn't in the rock records. Try another answer.`
          : `"${typed}" isn't in the rock records, and Wikipedia doesn't list it as one either. Try another answer.`;
    this.setHint(why, true);
    input.classList.remove('shake');
    void input.offsetWidth;
    input.classList.add('shake');
    input.select();
  }

  /**
   * Look an unlisted answer up on Wikidata/Wikipedia with the clock paused.
   * 'stale' means the round moved on while waiting.
   */
  private async checkLive(prompt: Prompt, typed: string): Promise<LookupResult | null | 'offline' | 'stale'> {
    const run = this.run;
    const index = run?.index;
    const input = this.$<HTMLInputElement>('#p-input');
    const dig = this.$<HTMLButtonElement>('#p-dig');
    this.frozenLeft = Math.max(0, this.roundEnds - performance.now());
    input.disabled = true;
    dig.disabled = true;
    this.setHint(`Checking the deep archives for "${typed}"… (clock paused)`);
    this.$('#p-hint').classList.add('checking');
    let result: LookupResult | null | 'offline';
    try {
      result = await lookUp(prompt, typed);
    } catch {
      result = 'offline';
    }
    if (this.run !== run || this.run?.index !== index || this.phase !== 'answering') return 'stale';
    this.roundEnds = performance.now() + (this.frozenLeft ?? 0);
    this.frozenLeft = null;
    input.disabled = false;
    dig.disabled = false;
    input.focus();
    this.setHint('Rarer answers dig deeper. One answer counts, so make it count.');
    return result;
  }

  /** Adds a looked-up answer to the prompt (once), so it shows in the reveal and matches next time. */
  private adopt(prompt: Prompt, answer: Answer): Answer {
    if (prompt.answers.includes(answer)) return answer;
    const key = keyOf(answer.text, prompt.strip);
    const existing = prompt.answers.find((a) => a.aliases.some((al) => keyOf(al, prompt.strip) === key));
    if (existing) return existing;
    prompt.answers.push(answer);
    forgetKeys(prompt);
    return answer;
  }

  private onInput(): void {
    if (!this.pending) return;
    const typed = this.$<HTMLInputElement>('#p-input').value.trim();
    if (typed !== this.pending.typed) {
      this.pending = null;
      this.setHint('Rarer answers dig deeper. One answer counts, so make it count.');
    }
  }

  private async resolve(answer: Answer | null, typed: string): Promise<void> {
    const run = this.run!;
    const prompt = run.prompts[run.index];
    this.phase = 'digging';
    cancelAnimationFrame(this.timerRaf);
    this.$<HTMLInputElement>('#p-input').disabled = true;
    this.$<HTMLButtonElement>('#p-dig').disabled = true;

    const tier: ResultTier = answer ? answer.tier : 'stalled';
    const info = TIERS[tier];
    const startScore = run.score;
    run.score += info.points;
    run.rounds.push({ prompt: prompt.q, answer: typed, matched: answer?.text ?? '', tier, points: info.points });

    if (!answer) sfx.stall();
    this.scene.setActivity('busy');
    this.show(answer ? ['#hud', '#ladder'] : ['#hud']);
    this.$('#ladder').className = 'ladder';
    this.$('#ladder-tier').textContent = '';

    let stopDrill = () => {};
    this.trackHud(startScore, run.score);
    await this.scene.digBy(info.points * METERS_PER_POINT, tier, answer ? answer.text : 'Stalled', (secs) => {
      if (info.points > 0) stopDrill = sfx.drill(secs);
    });
    stopDrill();
    cancelAnimationFrame(this.hudRaf);
    this.$('#hud-depth').textContent = `${fmt(this.scene.getDepth())} m`;
    this.$('#hud-score').textContent = String(run.score);
    this.renderPips();

    // impact: the better the answer, the bigger the hit and the longer the beat before the reveal
    const level = answer ? TIER_ORDER.length - TIER_ORDER.indexOf(answer.tier) : 0;
    if (answer) {
      sfx.land(level);
      this.setLadder(tier, true);
      if (level >= 3) this.flash(tier, level);
      this.scene.celebrate(tier);
    }
    const pause = store.settings.motion ? [0, 250, 380, 520, 750, 1050][level] : 150;
    await new Promise((r) => window.setTimeout(r, pause));
    if (this.run !== run) return;
    this.showReveal(prompt, answer, tier);
    window.setTimeout(() => {
      if (this.phase === 'reveal') this.scene.setActivity('idle');
    }, 2200);
  }

  /** Tier thresholds (metres dug this round) the ladder climbs through. */
  private static readonly LADDER: { tier: ResultTier; at: number }[] = [...TIER_ORDER]
    .reverse()
    .map((t) => ({ tier: t, at: TIERS[t].points * METERS_PER_POINT }));

  private setLadder(tier: ResultTier, final = false): void {
    const el = this.$('#ladder');
    const label = this.$('#ladder-tier');
    const info = TIERS[tier];
    label.textContent = info.name;
    el.style.setProperty('--tier', info.color);
    el.className = `ladder${final ? ' final' : ''}`;
    // restart the pop animation
    void label.offsetWidth;
    label.classList.remove('pop');
    void label.offsetWidth;
    label.classList.add('pop');
  }

  private flash(tier: ResultTier, level: number): void {
    if (!store.settings.motion) return;
    const el = document.createElement('div');
    el.className = 'flash';
    el.style.setProperty('--tier', TIERS[tier].color);
    el.style.setProperty('--strength', String(0.12 + (level - 3) * 0.14));
    this.root.appendChild(el);
    window.setTimeout(() => el.remove(), 900);
  }

  private trackHud(fromScore: number, toScore: number): void {
    const depthEl = this.$('#hud-depth');
    const scoreEl = this.$('#hud-score');
    const startDepth = this.scene.getDepth();
    const endDepth = startDepth + (toScore - fromScore) * METERS_PER_POINT;
    let rung = -1;
    let shownDepth = '';
    let shownScore = '';
    const loop = () => {
      const d = this.scene.getDepth();
      const depthText = `${fmt(d)} m`;
      const t = endDepth > startDepth ? (d - startDepth) / (endDepth - startDepth) : 1;
      const scoreText = String(Math.round(fromScore + (toScore - fromScore) * t));
      if (depthText !== shownDepth) depthEl.textContent = shownDepth = depthText;
      if (scoreText !== shownScore) scoreEl.textContent = shownScore = scoreText;
      // climb the tier ladder as the drill passes each band's depth
      const dug = d - startDepth;
      let reached = -1;
      Game.LADDER.forEach((r, i) => {
        if (dug >= r.at - 1) reached = i;
      });
      if (reached > rung && endDepth > startDepth) {
        rung = reached;
        this.setLadder(Game.LADDER[reached].tier);
        sfx.rung(reached);
      }
      this.hudRaf = requestAnimationFrame(loop);
    };
    this.hudRaf = requestAnimationFrame(loop);
  }

  private showReveal(prompt: Prompt, answer: Answer | null, tier: ResultTier): void {
    const run = this.run!;
    this.phase = 'reveal';
    const info = TIERS[tier];
    const last = run.index + 1 >= run.prompts.length;
    const metres = info.points * METERS_PER_POINT;
    const layer = stratumAt(this.scene.getDepth());

    const byTier = (t: ResultTier) => prompt.answers.filter((a) => a.tier === t && a !== answer);
    const sample = (t: ResultTier, n: number) => {
      const list = byTier(t).slice();
      const out: Answer[] = [];
      while (list.length && out.length < n) out.push(list.splice(Math.floor(Math.random() * list.length), 1)[0]);
      return out;
    };
    const core = prompt.answers.find((a) => a.tier === 'core');
    const rows: string[] = [];
    if (core) {
      rows.push(
        `<div class="row"><span><b style="color:${TIERS.core.color}">CORE</b>${esc(core.text)}${answer === core ? ' (you!)' : ''}</span><span>the rarest</span></div>`,
      );
    }
    const magma = sample('magma', 3);
    if (magma.length) {
      rows.push(
        `<div class="row"><span><b style="color:${TIERS.magma.color}">MAGMA</b>${magma.map((a) => esc(a.text)).join(', ')}</span><span>rare</span></div>`,
      );
    }
    const top = sample('topsoil', 3);
    if (top.length) {
      rows.push(
        `<div class="row"><span><b style="color:#F5EBDD">TOPSOIL</b>${top.map((a) => esc(a.text)).join(', ')}</span><span>everyone</span></div>`,
      );
    }

    const headline = answer ? `“${esc(answer.text)}”` : 'OUT OF TIME';
    const typedNote =
      answer && answer.text.toLowerCase() !== run.rounds[run.rounds.length - 1].answer.toLowerCase()
        ? `<p class="reveal-line typed-note" style="font-size:14px;opacity:.9">You typed “${esc(run.rounds[run.rounds.length - 1].answer)}”</p>`
        : '';
    const line = answer
      ? `${pick(info.lines)} +${fmt(metres)} m: you're now ${fmt(this.scene.getDepth())} m down in the ${layer.name.toLowerCase()} layer.`
      : pick(info.lines);

    const strike = tier === 'core' ? 'CORE STRIKE!' : tier === 'magma' ? 'DEEP CUT!' : '';
    const reveal = this.$('#reveal');
    reveal.className = `reveal t-${tier}`;
    reveal.innerHTML = `
      ${strike ? `<div class="strike">${strike}</div>` : ''}
      <div class="tier-chip" style="${chipStyle(tier)}">${info.name}${info.points ? ` · +${info.points}` : ''}</div>
      <div class="reveal-answer">${headline}</div>
      <p class="reveal-line">${line}</p>
      ${typedNote}
      <div class="dig-list panel"><div class="eyebrow">What was down there</div>${rows.join('')}</div>
      <button class="btn-primary" id="btn-next">${last ? 'SEE RESULTS' : 'KEEP DIGGING'}${ICON.down}</button>
    `;
    this.show(['#hud', '#reveal']);
    const next = this.$<HTMLButtonElement>('#btn-next');
    next.addEventListener('click', () => {
      if (this.phase !== 'reveal' || this.run !== run) return;
      reveal.innerHTML = '';
      sfx.click();
      run.index += 1;
      if (run.index >= run.prompts.length) this.finish();
      else this.beginPrompt();
    });
    // let a held Enter key from submitting settle before focusing
    window.setTimeout(() => next.focus(), 250);
  }

  private finish(): void {
    const run = this.run!;
    const record: DigRecord = {
      dig: run.dig,
      score: run.score,
      depth: run.score * METERS_PER_POINT,
      rounds: run.rounds,
    };
    if (run.kind === 'daily') store.recordDig(record, true);
    else if (run.kind === 'archive') store.recordDig(record, false);
    else store.recordUnnumbered(record);
    sfx.fanfare();
    this.showResults(record, run.kind, run.label);
  }

  // ------------------------------------------------------------ results

  private showResults(record: DigRecord, kind: RunKind, label: string): void {
    this.phase = 'results';
    window.clearInterval(this.clockTimer);
    this.scene.setActivity('idle');
    const layer = stratumAt(record.depth);
    const best = record.rounds.reduce((a, r) => Math.max(a, r.points), 0);
    const results = this.$('#results');
    const streak = liveStreak(this.today);
    results.innerHTML = `
      <div class="eyebrow">${esc(label)} · complete</div>
      <h2>You reached the ${layer.name}</h2>
      <div class="results-totals">
        <div class="stat"><div class="eyebrow">Score</div><div class="v">${record.score}</div></div>
        <div class="stat"><div class="eyebrow">Depth</div><div class="v">${fmt(record.depth)} m</div></div>
        <div class="stat"><div class="eyebrow">${kind === 'daily' ? 'Streak' : 'Best hit'}</div><div class="v">${kind === 'daily' ? streak : `+${best}`}</div></div>
      </div>
      <ol class="round-list">
        ${record.rounds
          .map(
            (r) => `<li>
              <span class="q">${esc(r.prompt)}</span>
              <span class="chip" style="${chipStyle(r.tier)}">${r.tier === 'stalled' ? 'STALLED' : `+${r.points}`}</span>
              <span class="a">${r.matched ? esc(r.matched) : '—'}</span>
            </li>`,
          )
          .join('')}
      </ol>
      <div class="results-actions">
        <button class="btn-primary" id="r-share">SHARE</button>
        <button class="btn-quiet" id="r-free">Free dig</button>
        <button class="btn-quiet" id="r-surface">Back to surface</button>
      </div>
      ${kind === 'daily' ? '<p class="next-dig">Next daily dig in <b id="r-next"></b></p>' : ''}
    `;
    this.show(['#results']);
    this.$('#r-share').addEventListener('click', () => this.share(record, label));
    this.$('#r-free').addEventListener('click', () => this.startFree());
    this.$('#r-surface').addEventListener('click', () => {
      sfx.click();
      this.showTitle();
    });
    const nextEl = results.querySelector('#r-next');
    if (nextEl) {
      const tick = () => (nextEl.textContent = fmtClock(msUntilNextDig()));
      tick();
      this.clockTimer = window.setInterval(tick, 1000);
    }
    this.$<HTMLButtonElement>('#r-share').focus();
  }

  private async share(record: DigRecord, label: string): Promise<void> {
    const layer = stratumAt(record.depth);
    const text = [
      `STRATA · ${label}`,
      record.rounds.map((r) => TIERS[r.tier].share).join(''),
      `${record.score} pts · ${fmt(record.depth)} m · ${layer.name}`,
    ].join('\n');
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      this.toast('Copied to clipboard');
    } catch {
      this.toast('Could not share. Try again.');
    }
  }

  private toast(text: string): void {
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.textContent = text;
    this.root.appendChild(el);
    window.setTimeout(() => el.remove(), 1800);
  }

  // ------------------------------------------------------------ dialogs

  private openDialog(title: string, body: string): HTMLElement {
    const dlg = this.$<HTMLDialogElement>('#dlg');
    const host = this.$('#dlg-body');
    host.innerHTML = `
      <div class="dialog-head">
        <h2 id="dlg-title">${title}</h2>
        <button class="icon-btn" id="dlg-close" aria-label="Close">${ICON.close}</button>
      </div>
      ${body}`;
    host.querySelector('#dlg-close')!.addEventListener('click', () => this.closeDialog());
    if (!dlg.open) dlg.showModal();
    return host;
  }

  private closeDialog(): void {
    const dlg = this.$<HTMLDialogElement>('#dlg');
    if (dlg.open) dlg.close();
  }

  private openMenu(): void {
    const host = this.openDialog(
      'Menu',
      `<div class="menu-list">
        <button class="btn-quiet" data-act="how">How to play</button>
        <button class="btn-quiet" data-act="archive">Archive</button>
        <button class="btn-quiet" data-act="packs">Themed packs</button>
        <button class="btn-quiet" data-act="free">Free dig</button>
        <button class="btn-quiet" data-act="stats">Statistics</button>
        <button class="btn-quiet" data-act="settings">Settings</button>
      </div>`,
    );
    const acts: Record<string, () => void> = {
      how: () => this.openHowTo(),
      archive: () => this.openArchive(),
      packs: () => this.openPacks(),
      free: () => this.startFree(),
      stats: () => this.openStats(),
      settings: () => this.openSettings(),
    };
    host.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => b.addEventListener('click', () => acts[b.dataset.act!]()));
  }

  private openHowTo(): void {
    this.openDialog(
      'How to play',
      `<p>Each dig has ${PROMPTS_PER_DIG} prompts, like <em>Name a type of pepper</em>. You get ${ROUND_SECONDS} seconds to type one answer.</p>
      <p>The rarer your answer, the deeper the drill goes. Obvious answers barely scratch the topsoil; the single rarest answer for each prompt strikes the core.</p>
      <div class="tier-table">
        ${TIER_ORDER.map(
          (t) =>
            `<div class="row"><span class="chip" style="${chipStyle(t)}">${TIERS[t].name}</span><span>+${TIERS[t].points} pts · ${fmt(TIERS[t].points * METERS_PER_POINT)} m${t === 'core' ? ' · one answer only' : ''}</span></div>`,
        ).join('')}
      </div>
      <p class="muted">Answers the records don't recognise don't count: try again while the clock runs. Spelling slips are forgiven. A new daily dig unlocks at midnight.</p>`,
    );
  }

  private openStats(): void {
    const s = store.stats;
    const avg = s.played ? Math.round(s.totalScore / s.played) : 0;
    const totalRounds = Object.values(s.tiers).reduce((a, b) => a + b, 0) || 1;
    const tiers: ResultTier[] = [...TIER_ORDER, 'stalled'];
    this.openDialog(
      'Statistics',
      `<div class="results-totals">
        <div class="stat"><div class="eyebrow">Played</div><div class="v">${s.played}</div></div>
        <div class="stat"><div class="eyebrow">Best</div><div class="v">${s.best}</div></div>
        <div class="stat"><div class="eyebrow">Average</div><div class="v">${avg}</div></div>
        <div class="stat"><div class="eyebrow">Streak</div><div class="v">${liveStreak(this.today)}</div></div>
        <div class="stat"><div class="eyebrow">Max streak</div><div class="v">${s.maxStreak}</div></div>
        <div class="stat"><div class="eyebrow">Cores hit</div><div class="v">${s.tiers.core}</div></div>
      </div>
      <div class="eyebrow">Where your answers landed</div>
      <div class="bars">
        ${tiers
          .map(
            (t) => `<div class="bar"><span>${TIERS[t].name}</span><span class="track"><span class="fill" style="display:block;width:${(s.tiers[t] / totalRounds) * 100}%;background:${t === 'stalled' ? '#6b5d50' : TIERS[t].color}"></span></span><span>${s.tiers[t]}</span></div>`,
          )
          .join('')}
      </div>`,
    );
  }

  private openSettings(): void {
    const host = this.openDialog(
      'Settings',
      `<label class="toggle-row"><span>Sound effects</span><input type="checkbox" id="set-sound" ${store.settings.sound ? 'checked' : ''}></label>
       <label class="toggle-row"><span>Motion and screen shake</span><input type="checkbox" id="set-motion" ${store.settings.motion ? 'checked' : ''}></label>
       <p class="muted">Progress and streaks are saved in this browser only.</p>`,
    );
    host.querySelector<HTMLInputElement>('#set-sound')!.addEventListener('change', (e) => {
      store.setSetting('sound', (e.target as HTMLInputElement).checked);
      this.applySettings();
    });
    host.querySelector<HTMLInputElement>('#set-motion')!.addEventListener('change', (e) => {
      store.setSetting('motion', (e.target as HTMLInputElement).checked);
      this.applySettings();
    });
  }

  private openArchive(): void {
    const rows: string[] = [];
    const oldest = Math.max(1, this.today - 29);
    for (let d = this.today; d >= oldest; d--) {
      const rec = store.dig(d);
      const date = dateForDig(d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
      rows.push(`<div class="list-row">
        <span class="meta"><b>Dig #${d}${d === this.today ? ' · Today' : ''}</b><small>${date}${rec ? ` · ${rec.score} pts · ${fmt(rec.depth)} m` : ''}</small></span>
        <button class="btn-quiet" data-dig="${d}">${rec ? 'Results' : 'Dig'}</button>
      </div>`);
    }
    const host = this.openDialog('Archive', `<p class="muted">Missed a day? Past digs don't count towards your streak.</p>${rows.join('')}`);
    host.querySelectorAll<HTMLButtonElement>('[data-dig]').forEach((b) =>
      b.addEventListener('click', () => {
        const d = Number(b.dataset.dig);
        this.closeDialog();
        unlockAudio();
        sfx.click();
        const rec = store.dig(d);
        if (rec) this.showResults(rec, d === this.today ? 'daily' : 'archive', `Dig #${d}`);
        else this.startRun(d === this.today ? 'daily' : 'archive', d, `Dig #${d}`, promptsForDig(d));
      }),
    );
  }

  private openPacks(): void {
    const rows = CATEGORIES.map((c) => {
      const count = PROMPTS.filter((p) => p.cat === c.id).length;
      return `<div class="list-row">
        <span class="meta"><b>${c.name}</b><small>${c.blurb} ${count} prompts.</small></span>
        <button class="btn-quiet" data-pack="${c.id}">Dig</button>
      </div>`;
    });
    const host = this.openDialog('Themed packs', `<p class="muted">${PROMPTS_PER_DIG} random prompts from one theme. Just for fun: no streaks.</p>${rows.join('')}`);
    host.querySelectorAll<HTMLButtonElement>('[data-pack]').forEach((b) =>
      b.addEventListener('click', () => {
        const cat = CATEGORIES.find((c) => c.id === b.dataset.pack)!;
        unlockAudio();
        sfx.click();
        this.startRun('pack', 0, cat.name, randomPrompts(PROMPTS.filter((p) => p.cat === cat.id)));
      }),
    );
  }
}
