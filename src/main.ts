import './style.css';
import { Scene, titleSurface } from './scene';
import { Game } from './game';

function syncSurface(): void {
  document.documentElement.style.setProperty('--surface', `${titleSurface(window.innerHeight)}px`);
}

async function boot(): Promise<void> {
  syncSurface();
  window.addEventListener('resize', syncSurface);

  // Pixi draws text with the web fonts, so wait for them (but never forever).
  await Promise.race([
    Promise.all([document.fonts.load('16px Bungee'), document.fonts.load('700 16px "Space Grotesk"')]),
    new Promise((r) => setTimeout(r, 2500)),
  ]).catch(() => undefined);

  const scene = new Scene();
  await scene.init(document.getElementById('stage')!);
  new Game(scene, document.getElementById('ui')!);
}

void boot();
