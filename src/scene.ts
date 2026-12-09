import { Application, Container, Graphics, GraphicsContext, Sprite, Text, Texture } from 'pixi.js';
import { mulberry32 } from './daily';
import { STRATA, WORLD_DEPTH, stratumAt, TIERS, type ResultTier } from './tiers';

/** Pixels per metre of depth. */
export const PX_PER_M = 0.55;
const toPx = (m: number) => m * PX_PER_M;

/** Where the ground line sits on screen on the title screen. */
export const titleSurface = (screenH: number) => Math.round(Math.min(Math.max(screenH * 0.42, 250), 430));

const INK = 0x1b1714;
const HARDHAT = 0xffc531;
const STEEL = 0xb8c0cc;
const TUNNEL = 0x2a1e15;

const FLAG_FRAMES = 16;
const BIT_FRAMES = 12;

type Mode = 'title' | 'play';
/** idle: a calm scene (typing, menus) capped at 30 fps. busy: drilling, uncapped. */
export type Activity = 'idle' | 'busy';

interface Particle {
  s: Sprite;
  vx: number;
  vy: number;
  life: number;
  max: number;
  gravity: number;
}

interface Marker {
  depth: number;
  label: string;
  tier: ResultTier;
}

/** Something drawn in the world that only needs rendering when on screen. */
interface Chunk {
  obj: Container;
  top: number;
  bottom: number;
  update?: (t: number, dt: number) => void;
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class Scene {
  readonly app = new Application();
  private W = 0;
  private H = 0;
  private drillX = 0;

  private world = new Container();
  private skyLayer = new Container();
  private clouds: { g: Graphics; speed: number; w: number }[] = [];
  private ground = new Container();
  private fx = new Container();
  private chunks: Chunk[] = [];
  private shaft = new Graphics();
  private rig = new Container();
  private flag = new Graphics();
  private flagFrames: GraphicsContext[] = [];
  private flagFrame = -1;
  private drill = new Container();
  private bits = new Graphics();
  private bitFrames: GraphicsContext[] = [];
  private bitFrame = -1;
  private markerLayer = new Container();
  private particleLayer = new Container();
  private particles: Particle[] = [];
  private liveParticles = 0;
  private markers: Marker[] = [];

  private depth = 0; // metres, as drawn
  private drawnShaft = -1;
  private cameraY = 0;
  private mode: Mode = 'title';
  private spin = 0;
  private spinSpeed = 2;
  private shakeAmp = 0;
  private time = 0;
  private motion = true;
  private digging = false;

  async init(parent: HTMLElement): Promise<void> {
    const dpr = window.devicePixelRatio || 1;
    await this.app.init({
      resizeTo: window,
      background: '#F6D7A7',
      // Sharp high-DPI screens don't need multisampling: skipping it saves a lot of GPU fill.
      antialias: dpr < 1.5,
      resolution: Math.min(dpr, 2),
      autoDensity: true,
      powerPreference: 'high-performance',
    });
    parent.appendChild(this.app.canvas);
    this.app.canvas.setAttribute('aria-hidden', 'true');

    this.world.addChild(this.skyLayer, this.ground, this.fx, this.shaft, this.markerLayer, this.rig, this.drill, this.particleLayer);
    this.app.stage.addChild(this.world);

    for (let i = 0; i < 220; i++) {
      const s = new Sprite(Texture.WHITE);
      s.anchor.set(0.5);
      s.visible = false;
      this.particleLayer.addChild(s);
      this.particles.push({ s, vx: 0, vy: 0, life: 0, max: 1, gravity: 0 });
    }

    this.buildFrames();
    this.build();
    this.cameraY = this.targetCamera();

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => this.build(), 120);
    });

    this.setActivity('idle');
    this.app.ticker.add((tk) => this.tick(Math.min(tk.deltaMS, 50) / 1000));
  }

  setMotion(on: boolean): void {
    this.motion = on;
  }

  setMode(mode: Mode): void {
    this.mode = mode;
  }

  setActivity(activity: Activity): void {
    this.app.ticker.maxFPS = activity === 'idle' ? 30 : 0;
  }

  getDepth(): number {
    return this.depth;
  }

  reset(): void {
    this.depth = 0;
    this.markers = [];
    this.drawMarkers();
    this.drawShaft(true);
  }

  /** Winch the drill back up to the surface. */
  retract(): Promise<void> {
    this.markers = [];
    this.drawMarkers();
    const from = this.depth;
    if (from <= 0) return Promise.resolve();
    const seconds = this.motion ? Math.min(0.6 + from / 4000, 1.4) : 0.3;
    this.spinSpeed = -8;
    this.setActivity('busy');
    return new Promise((resolve) => {
      const start = performance.now();
      const step = () => {
        const t = Math.min((performance.now() - start) / (seconds * 1000), 1);
        this.depth = from * (1 - easeInOut(t));
        if (t < 1) {
          requestAnimationFrame(step);
          return;
        }
        this.depth = 0;
        this.spinSpeed = 2;
        this.setActivity('idle');
        resolve();
      };
      requestAnimationFrame(step);
    });
  }

  /** Drill down by `metres`; resolves once the drill has landed. */
  digBy(metres: number, tier: ResultTier, label: string, onStart?: (seconds: number) => void): Promise<void> {
    const from = this.depth;
    const to = from + metres;
    // deeper digs take longer, so the tier ladder has time to build suspense
    const seconds = metres <= 0 ? 0.6 : this.motion ? Math.min(1.1 + metres / 650, 2.8) : 0.5;
    onStart?.(seconds);
    this.digging = metres > 0;
    this.setActivity('busy');
    return new Promise((resolve) => {
      const start = performance.now();
      const step = () => {
        const t = Math.min((performance.now() - start) / (seconds * 1000), 1);
        this.depth = from + (to - from) * easeInOut(t);
        this.spinSpeed = metres > 0 ? 6 + 30 * Math.sin(Math.PI * t) : 0.5;
        if (metres > 0 && this.motion) this.shakeAmp = Math.max(this.shakeAmp, 1.6);
        if (metres > 0 && Math.random() < 0.9) this.emitDebris(3);
        if (t < 1) {
          requestAnimationFrame(step);
          return;
        }
        this.digging = false;
        this.spinSpeed = 2;
        if (metres > 0) {
          this.markers.push({ depth: to, label, tier });
          this.drawMarkers();
        }
        this.land(tier);
        resolve();
      };
      requestAnimationFrame(step);
    });
  }

  /** Extra fanfare for the best answers: a shower of sparks from the top of the screen. */
  celebrate(tier: ResultTier): void {
    if (tier !== 'core' && tier !== 'magma') return;
    const colors = tier === 'core' ? [0xffd23f, 0xffffff, 0xffc531, 0xfff0b3] : [0xff8a2a, 0xffd23f, 0xe2531f];
    const n = tier === 'core' ? 120 : 50;
    for (let i = 0; i < n; i++) {
      const p = this.freeParticle();
      if (!p) return;
      const size = 3 + Math.random() * 5;
      p.s.visible = true;
      p.s.tint = colors[Math.floor(Math.random() * colors.length)];
      p.s.width = size;
      p.s.height = size * (0.6 + Math.random() * 0.8);
      p.s.rotation = Math.random() * Math.PI;
      p.s.position.set(Math.random() * this.W, this.cameraY - 20 - Math.random() * 120);
      p.vx = (Math.random() - 0.5) * 80;
      p.vy = 120 + Math.random() * 220;
      p.gravity = 180;
      p.max = p.life = 1.6 + Math.random() * 1.2;
    }
  }

  // ---------------------------------------------------------------- frame

  private tick(dt: number): void {
    this.time += dt;
    // camera
    const target = this.targetCamera();
    const k = this.digging ? 10 : 4;
    this.cameraY += (target - this.cameraY) * (1 - Math.exp(-dt * k));
    this.shakeAmp *= Math.exp(-dt * 6);
    if (this.shakeAmp < 0.05) this.shakeAmp = 0;
    const sx = this.motion && this.shakeAmp ? (Math.random() - 0.5) * this.shakeAmp * 2 : 0;
    const sy = this.motion && this.shakeAmp ? (Math.random() - 0.5) * this.shakeAmp * 2 : 0;
    this.world.position.set(Math.round(sx), Math.round(-this.cameraY + sy));

    // cull and animate world chunks
    const viewTop = this.cameraY - 60;
    const viewBottom = this.cameraY + this.H + 60;
    for (const c of this.chunks) {
      const on = c.bottom >= viewTop && c.top <= viewBottom;
      c.obj.visible = on;
      if (on && c.update) c.update(this.time, dt);
    }

    // drill: swap between pre-drawn frames instead of redrawing
    this.spin += dt * this.spinSpeed;
    this.drill.position.set(this.drillX, toPx(this.depth));
    const bf = Math.floor((((this.spin * 0.9) % 1) + 1) % 1 * BIT_FRAMES) % BIT_FRAMES;
    if (bf !== this.bitFrame) {
      this.bitFrame = bf;
      this.bits.context = this.bitFrames[bf];
    }
    this.drawShaft(false);

    // sky
    if (this.cameraY < 40) {
      const ff = Math.floor(this.time * 14) % FLAG_FRAMES;
      if (ff !== this.flagFrame) {
        this.flagFrame = ff;
        this.flag.context = this.flagFrames[ff];
      }
      for (const c of this.clouds) {
        c.g.x += c.speed * dt;
        if (c.g.x > this.W + 40) c.g.x = -c.w - 40;
      }
    }

    // idle dust while waiting underground
    if (!this.digging && this.depth > 0 && Math.random() < dt * 3) this.emitDebris(1, 0.4);

    // particles
    if (this.liveParticles > 0) {
      let live = 0;
      for (const p of this.particles) {
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.s.visible = false;
          continue;
        }
        live++;
        p.vy += p.gravity * dt;
        p.s.x += p.vx * dt;
        p.s.y += p.vy * dt;
        p.s.alpha = Math.min(1, (p.life / p.max) * 1.5);
      }
      this.liveParticles = live;
    }
  }

  private targetCamera(): number {
    if (this.mode === 'title') return -titleSurface(this.H);
    const drillY = toPx(this.depth);
    return Math.max(drillY - this.H * 0.4, -this.H * 0.16);
  }

  private track(obj: Container, top: number, bottom: number, update?: Chunk['update']): void {
    this.chunks.push({ obj, top, bottom, update });
  }

  // ---------------------------------------------------------------- build

  /** Pre-draw the animated bits once; frames are swapped at runtime. */
  private buildFrames(): void {
    for (let f = 0; f < FLAG_FRAMES; f++) {
      const t = (f / FLAG_FRAMES) * Math.PI * 2;
      const ctx = new GraphicsContext();
      ctx.rect(-1.5, -140, 3, 30).fill(INK);
      const pts: number[] = [1, -140];
      for (let i = 0; i <= 6; i++) pts.push(1 + i * 4, -140 + Math.sin(t - i * 0.7) * 1.6 * (i / 6));
      for (let i = 6; i >= 0; i--) pts.push(1 + i * 4, -128 + Math.sin(t - i * 0.7) * 1.6 * (i / 6));
      ctx.poly(pts).fill(0xe2531f);
      this.flagFrames.push(ctx);
    }
    const topY = -12;
    const tipY = 22;
    const half = (y: number) => (15 * (tipY - y)) / (tipY - topY + 2);
    for (let f = 0; f < BIT_FRAMES; f++) {
      const ctx = new GraphicsContext();
      for (let i = 0; i < 3; i++) {
        const p = (f / BIT_FRAMES + i / 3) % 1;
        const y0 = topY + p * (tipY - topY - 4);
        const y1 = y0 + 6;
        ctx.moveTo(-half(y0) + 2, y0).lineTo(half(y1) - 2, y1);
      }
      ctx.stroke({ width: 3, color: 0x6c7588, cap: 'round' });
      this.bitFrames.push(ctx);
    }
  }

  private build(): void {
    this.W = this.app.screen.width;
    this.H = this.app.screen.height;
    this.drillX = Math.round(Math.min(Math.max(this.W * 0.14, 86), 210));
    for (const c of [this.skyLayer, this.ground, this.fx, this.rig, this.drill]) {
      for (const child of c.removeChildren()) {
        // the shared frame contexts must survive a rebuild
        if (child === this.flag || child === this.bits) continue;
        child.destroy({ children: true });
      }
    }
    this.clouds = [];
    this.chunks = [];
    this.flagFrame = -1;
    this.bitFrame = -1;
    this.buildSky();
    this.buildGround();
    this.buildRuler();
    this.buildRig();
    this.buildDrill();
    this.drawShaft(true);
    this.drawMarkers();
  }

  private buildSky(): void {
    const { W, H } = this;
    const rand = mulberry32(7);
    const sun = new Graphics();
    sun.circle(0, 0, 78).fill({ color: 0xffb347, alpha: 0.22 });
    sun.circle(0, 0, 54).fill(0xffb347);
    sun.position.set(W * 0.8, -Math.min(H * 0.33, 260));
    this.skyLayer.addChild(sun);
    this.track(sun, sun.y - 80, sun.y + 80, (t) => sun.scale.set(1 + Math.sin(t * 0.8) * 0.02));

    const cloudCount = Math.max(3, Math.round(W / 320));
    for (let i = 0; i < cloudCount; i++) {
      const g = new Graphics();
      const w = 90 + rand() * 120;
      const h = 22 + rand() * 10;
      g.roundRect(0, 0, w, h, h / 2).fill(0xfbe6c4);
      g.roundRect(w * 0.2, -h * 0.7, w * 0.45, h * 1.1, h * 0.55).fill(0xfbe6c4);
      g.position.set(rand() * W, -60 - rand() * Math.min(H * 0.42, 360));
      this.skyLayer.addChild(g);
      this.clouds.push({ g, speed: 6 + rand() * 10, w });
    }

    const hills = new Graphics();
    for (let x = -80; x < W + 160; x += 150 + rand() * 120) {
      hills.ellipse(x, 6, 90 + rand() * 90, 26 + rand() * 40).fill(0xebc48f);
    }
    for (let x = -60; x < W + 160; x += 120 + rand() * 140) {
      hills.ellipse(x, 6, 70 + rand() * 70, 16 + rand() * 24).fill(0x8dbb5c);
    }
    for (let i = 0; i < Math.round(W / 260); i++) {
      const x = rand() * W;
      if (Math.abs(x - this.drillX) < 90) continue;
      const h = 18 + rand() * 16;
      hills.rect(x - 2, -h, 4, h).fill(0x4a2e1a);
      hills.circle(x, -h - 8, 11 + rand() * 6).fill(0x4e8a34);
    }
    this.skyLayer.addChild(hills);
    this.track(this.skyLayer, -H * 2, 20);
  }

  private buildGround(): void {
    const { W } = this;
    const rand = mulberry32(42);
    const bottom = toPx(WORLD_DEPTH) + 4000;

    STRATA.forEach((s, i) => {
      const g = new Graphics();
      const top = toPx(s.top);
      const isLast = i + 1 >= STRATA.length;
      const next = isLast ? bottom : toPx(STRATA[i + 1].top);
      // each layer only reaches a little past the next one's jagged edge, so off-screen layers can be culled
      const fillTo = isLast ? bottom : next + 40;
      const pts: number[] = [];
      for (let x = -20; x <= W + 40; x += 34) pts.push(x, i === 0 ? top : top + (rand() - 0.5) * 18);
      pts.push(W + 40, fillTo, -20, fillTo);
      g.poly(pts).fill(s.base);

      const span = next - top;
      const bands = Math.max(2, Math.round(span / 120));
      for (let b = 0; b < bands; b++) {
        const y = top + span * ((b + 0.5 + (rand() - 0.5) * 0.4) / bands);
        const th = 8 + rand() * 22;
        const up: number[] = [];
        const down: number[] = [];
        const phase = rand() * 10;
        const amp = 3 + rand() * 6;
        for (let x = -20; x <= W + 40; x += 40) {
          const w = Math.sin(x / 140 + phase) * amp;
          up.push(x, y + w);
          down.unshift(x, y + th + w + Math.sin(x / 90 + phase) * 2);
        }
        g.poly([...up, ...down]).fill({ color: b % 2 ? s.dark : s.light, alpha: 0.55 });
      }

      const count = Math.min(220, Math.round((W * span) / 5200));
      for (let p = 0; p < count; p++) {
        const x = rand() * W;
        const y = top + 12 + rand() * (span - 24);
        const rx = 2 + rand() * 7;
        g.ellipse(x, y, rx, rx * (0.5 + rand() * 0.3)).fill({ color: rand() < 0.5 ? s.dark : s.light, alpha: 0.9 });
      }

      if (s.id === 'topsoil') this.decorateTopsoil(g, rand, top, next);
      if (s.id === 'clay') this.decorateClay(g, rand, top, next);
      if (s.id === 'bedrock') this.decorateBedrock(g, rand, top, next);
      if (s.id === 'magma') this.decorateMagma(rand, top, next);
      if (s.id === 'core') this.decorateCore(rand, top);

      if (i === 0) {
        g.rect(-20, -8, W + 60, 14).fill(0x5e9c3f);
        g.rect(-20, -10, W + 60, 4).fill(0x3f7a2c);
        for (let x = -10; x < W + 20; x += 9 + rand() * 10) {
          const h = 4 + rand() * 7;
          g.poly([x, -8, x + 3, -8 - h, x + 6, -8]).fill(0x3f7a2c);
        }
      }
      this.ground.addChild(g);
      this.track(g, top - 30, fillTo);
    });
  }

  private decorateTopsoil(g: Graphics, rand: () => number, top: number, next: number): void {
    const { W } = this;
    for (let x = 30; x < W; x += 70 + rand() * 120) {
      let px = x;
      let py = top + 4;
      g.moveTo(px, py);
      const len = 3 + Math.floor(rand() * 4);
      for (let i = 0; i < len; i++) {
        px += (rand() - 0.5) * 20;
        py += 10 + rand() * 14;
        g.lineTo(px, py);
      }
      g.stroke({ width: 2, color: 0x4a2e1a, alpha: 0.8, cap: 'round', join: 'round' });
    }
    for (let i = 0; i < Math.round(W / 420); i++) {
      const x = 40 + rand() * (W - 80);
      const y = top + 80 + rand() * (next - top - 110);
      if (rand() < 0.5) {
        g.roundRect(x - 12, y - 2, 24, 4, 2).fill(0xe9d3b4);
        g.circle(x - 12, y - 2, 3).circle(x - 12, y + 2, 3).circle(x + 12, y - 2, 3).circle(x + 12, y + 2, 3).fill(0xe9d3b4);
      } else {
        g.circle(x, y, 6).fill(0xb8c0cc).circle(x, y, 3).fill(0x8a929e);
      }
    }
  }

  private decorateClay(g: Graphics, rand: () => number, top: number, next: number): void {
    const { W } = this;
    for (let i = 0; i < Math.max(3, Math.round(W / 260)); i++) {
      const x = 30 + rand() * (W - 60);
      const y = top + 50 + rand() * (next - top - 100);
      if (Math.abs(x - this.drillX) < 40) continue;
      const r = 10 + rand() * 9;
      g.circle(x, y, r).fill(0xe3a873);
      g.moveTo(x, y);
      for (let a = 0; a < Math.PI * 5; a += 0.3) {
        const rr = (a / (Math.PI * 5)) * r * 0.9;
        g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.stroke({ width: 2, color: 0x7e3e15, alpha: 0.9 });
      g.circle(x, y, r).stroke({ width: 2, color: 0x7e3e15, alpha: 0.9 });
    }
  }

  private decorateBedrock(g: Graphics, rand: () => number, top: number, next: number): void {
    const { W } = this;
    for (let i = 0; i < Math.round(W / 140); i++) {
      let x = rand() * W;
      let y = top + rand() * (next - top);
      g.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += (rand() - 0.5) * 40;
        y += 8 + rand() * 18;
        g.lineTo(x, y);
      }
      g.stroke({ width: 2, color: 0x343a47, alpha: 0.9 });
    }
    const colors = [0x3fd0b6, 0x9b7bea, 0x7fd6ff];
    for (let i = 0; i < Math.max(4, Math.round(W / 150)); i++) {
      const x = 20 + rand() * (W - 40);
      const y = top + 40 + rand() * (next - top - 80);
      if (Math.abs(x - this.drillX) < 30) continue;
      const c = new Graphics();
      const col = colors[Math.floor(rand() * colors.length)];
      const n = 2 + Math.floor(rand() * 3);
      for (let k = 0; k < n; k++) {
        const ang = -Math.PI / 2 + (k - (n - 1) / 2) * 0.45;
        const len = 12 + rand() * 12;
        const w = 4 + rand() * 2;
        const tx = Math.cos(ang) * len;
        const ty = Math.sin(ang) * len;
        const nx = -Math.sin(ang) * w;
        const ny = Math.cos(ang) * w;
        c.poly([nx, ny, tx + nx * 0.6, ty + ny * 0.6, tx * 1.25, ty * 1.25, tx - nx * 0.6, ty - ny * 0.6, -nx, -ny]).fill(col);
        c.poly([0, 0, tx + nx * 0.6, ty + ny * 0.6, tx * 1.25, ty * 1.25]).fill({ color: 0xffffff, alpha: 0.35 });
      }
      c.position.set(x, y);
      this.fx.addChild(c);
      const phase = rand() * 6;
      this.track(c, y - 40, y + 20, (t) => (c.alpha = 0.75 + Math.sin(t * 2 + phase) * 0.25));
    }
  }

  private decorateMagma(rand: () => number, top: number, next: number): void {
    const { W } = this;
    const veins = new Graphics();
    for (let i = 0; i < Math.max(4, Math.round((next - top) / 90)); i++) {
      const y0 = top + 30 + rand() * (next - top - 60);
      const phase = rand() * 10;
      const amp = 8 + rand() * 18;
      veins.moveTo(-20, y0);
      for (let x = -20; x <= W + 40; x += 24) veins.lineTo(x, y0 + Math.sin(x / (60 + rand() * 4) + phase) * amp);
      veins.stroke({ width: 3 + rand() * 4, color: 0xff8a2a, cap: 'round', join: 'round' });
    }
    this.fx.addChild(veins);
    this.track(veins, top, next, (t) => (veins.alpha = 0.7 + Math.sin(t * 1.6) * 0.3));

    for (let i = 0; i < Math.max(3, Math.round(W / 300)); i++) {
      const x = 30 + rand() * (W - 60);
      const y = top + 60 + rand() * (next - top - 120);
      const pocket = new Graphics();
      const r = 16 + rand() * 20;
      pocket.ellipse(0, 0, r * 1.6, r).fill({ color: 0xffb347, alpha: 0.35 });
      pocket.ellipse(0, 0, r, r * 0.6).fill(0xffd23f);
      pocket.position.set(x, y);
      this.fx.addChild(pocket);
      const phase = rand() * 6;
      this.track(pocket, y - r, y + r, (t) => pocket.scale.set(1 + Math.sin(t * 2.4 + phase) * 0.08));
    }
  }

  private decorateCore(rand: () => number, top: number): void {
    const { W } = this;
    const glow = new Graphics();
    const bands = [0xffc531, 0xffd23f, 0xffe27a, 0xfff0b3, 0xfffbe8];
    bands.forEach((c, i) => glow.rect(-20, top + 120 + i * 150, W + 60, 4000).fill(c));
    this.fx.addChild(glow);
    this.track(glow, top + 120, top + 5000);

    // drifting sparks: sprites moved each frame (no geometry rebuilds)
    const sparks = new Container();
    const pts: { s: Sprite; x: number; y: number; v: number }[] = [];
    for (let i = 0; i < 60; i++) {
      const s = new Sprite(Texture.WHITE);
      const size = 2 + rand() * 4;
      s.width = size;
      s.height = size;
      s.anchor.set(0.5);
      s.alpha = 0.8;
      sparks.addChild(s);
      pts.push({ s, x: rand() * W, y: rand() * 900, v: 20 + rand() * 50 });
    }
    this.fx.addChild(sparks);
    this.track(sparks, top - 20, top + 920, (t) => {
      for (const p of pts) {
        const y = (((p.y - t * p.v) % 900) + 900) % 900;
        p.s.position.set(p.x + Math.sin(t + p.y) * 6, top + y);
      }
    });
  }

  private buildRuler(): void {
    const { W } = this;
    const ruler = new Graphics();
    const x = W - 10;
    for (let m = 100; m <= WORLD_DEPTH; m += 100) {
      const major = m % 500 === 0;
      ruler.rect(x - (major ? 14 : 7), toPx(m) - 1, major ? 14 : 7, 2).fill({ color: INK, alpha: 0.55 });
      if (major) {
        const label = new Text({
          text: `${m.toLocaleString()} m`,
          style: { fontFamily: 'Space Grotesk, sans-serif', fontSize: 11, fontWeight: '700', fill: 0x1b1714 },
        });
        label.alpha = 0.6;
        label.anchor.set(1, 0.5);
        label.position.set(x - 18, toPx(m));
        this.ground.addChild(label);
        this.track(label, toPx(m) - 10, toPx(m) + 10);
      }
    }
    this.ground.addChild(ruler);
    for (const s of STRATA) {
      if (s.top === 0) continue;
      const tag = new Text({
        text: s.name.toUpperCase(),
        style: { fontFamily: 'Bungee, sans-serif', fontSize: 14, fill: 0x1b1714, letterSpacing: 2 },
      });
      tag.alpha = 0.55;
      tag.anchor.set(1, 0);
      tag.position.set(x - 18, toPx(s.top) + 12);
      this.ground.addChild(tag);
      this.track(tag, toPx(s.top), toPx(s.top) + 40);
    }
  }

  private buildRig(): void {
    const g = new Graphics();
    g.moveTo(0, -112).lineTo(-30, -8).moveTo(0, -112).lineTo(30, -8);
    g.moveTo(-18, -50).lineTo(18, -50).moveTo(-24, -28).lineTo(24, -28);
    g.moveTo(-14, -76).lineTo(14, -76);
    g.stroke({ width: 6, color: INK, cap: 'round' });
    g.roundRect(-46, -10, 92, 10, 3).fill(INK);
    g.roundRect(-78, -34, 34, 26, 4).fill(HARDHAT).stroke({ width: 4, color: INK });
    g.rect(-70, -28, 10, 8).fill(INK);
    g.rect(-64, -46, 6, 12).fill(INK);
    g.circle(0, -112, 6).fill(HARDHAT).stroke({ width: 3, color: INK });
    this.rig.addChild(g, this.flag);
    this.rig.position.set(this.drillX, -6);
  }

  private buildDrill(): void {
    const body = new Graphics();
    body.roundRect(-16, -34, 32, 20, 4).fill(HARDHAT).stroke({ width: 3, color: INK });
    body.rect(-10, -28, 20, 4).fill(INK);
    body.poly([-15, -14, 15, -14, 0, 24]).fill(STEEL).stroke({ width: 3, color: INK, join: 'round' });
    this.drill.addChild(body, this.bits);
  }

  private drawShaft(force: boolean): void {
    const d = Math.round(toPx(this.depth));
    if (!force && d === this.drawnShaft) return;
    this.drawnShaft = d;
    const s = this.shaft;
    s.clear();
    if (d <= 0) return;
    s.rect(this.drillX - 15, -2, 30, d - 10).fill(TUNNEL);
    s.rect(this.drillX - 15, -2, 3, d - 10).fill({ color: 0x000000, alpha: 0.35 });
    s.rect(this.drillX + 12, -2, 3, d - 10).fill({ color: 0xffffff, alpha: 0.08 });
    s.rect(this.drillX - 1, -8, 2, d - 30).fill(0x8a929e);
  }

  private drawMarkers(): void {
    for (const child of this.markerLayer.removeChildren()) child.destroy({ children: true });
    for (const m of this.markers) {
      const tier = TIERS[m.tier];
      const c = new Container();
      const text = new Text({
        text: `${m.label}  +${tier.points}`,
        style: { fontFamily: 'Space Grotesk, sans-serif', fontSize: 13, fontWeight: '700', fill: tier.ink },
      });
      const padX = 8;
      const bg = new Graphics();
      bg.roundRect(0, -12, text.width + padX * 2, 24, 5).fill(parseInt(tier.color.slice(1), 16)).stroke({ width: 2, color: INK });
      text.position.set(padX, -text.height / 2);
      const peg = new Graphics();
      peg.rect(-14, -1, 14, 2).fill(INK);
      c.addChild(peg, bg, text);
      c.position.set(this.drillX + 30, toPx(m.depth) - 4);
      this.markerLayer.addChild(c);
    }
  }

  // ---------------------------------------------------------------- particles

  private freeParticle(): Particle | undefined {
    const p = this.particles.find((q) => q.life <= 0);
    if (p) this.liveParticles++;
    return p;
  }

  private emitDebris(n: number, speed = 1): void {
    const layer = stratumAt(this.depth);
    const cols = [layer.base, layer.dark, layer.light];
    const x = this.drillX;
    const y = toPx(this.depth) + 18;
    for (let i = 0; i < n; i++) {
      const p = this.freeParticle();
      if (!p) return;
      const size = 2 + Math.random() * 4;
      p.s.visible = true;
      p.s.tint = cols[Math.floor(Math.random() * 3)];
      p.s.width = size;
      p.s.height = size;
      p.s.rotation = Math.random() * Math.PI;
      p.s.position.set(x + (Math.random() - 0.5) * 20, y);
      const dir = Math.random() < 0.5 ? -1 : 1;
      p.vx = dir * (40 + Math.random() * 120) * speed;
      p.vy = (-80 - Math.random() * 120) * speed;
      p.gravity = 500;
      p.max = p.life = 0.5 + Math.random() * 0.4;
    }
  }

  private land(tier: ResultTier): void {
    const level = { stalled: 0, topsoil: 1, clay: 2, bedrock: 3, magma: 4, core: 5 }[tier];
    if (this.motion) this.shakeAmp = level <= 1 ? 2 : level * level * 1.2 + 2;
    const colors =
      tier === 'core'
        ? [0xffd23f, 0xffffff, 0xffc531]
        : tier === 'magma'
          ? [0xff8a2a, 0xffd23f, 0xe2531f]
          : tier === 'bedrock'
            ? [0x3fd0b6, 0x9b7bea, 0x7fd6ff, 0xf5ebdd]
            : [0xf5ebdd, 0xffc531];
    const n = 8 + level * level * 4;
    const x = this.drillX;
    const y = toPx(this.depth) + 10;
    for (let i = 0; i < n; i++) {
      const p = this.freeParticle();
      if (!p) return;
      const ang = Math.random() * Math.PI * 2;
      const sp = 80 + Math.random() * (120 + level * 60);
      const size = 2 + Math.random() * (3 + level);
      p.s.visible = true;
      p.s.tint = colors[Math.floor(Math.random() * colors.length)];
      p.s.width = size;
      p.s.height = size;
      p.s.position.set(x, y);
      p.vx = Math.cos(ang) * sp;
      p.vy = Math.sin(ang) * sp - 60;
      p.gravity = 260;
      p.max = p.life = 0.6 + Math.random() * (0.6 + level * 0.15);
    }
  }
}
