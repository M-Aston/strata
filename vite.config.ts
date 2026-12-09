import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths, so the built game works from any folder:
  // GitHub Pages (username.github.io/repo-name/), Netlify, itch.io, or a USB stick.
  base: './',
});
