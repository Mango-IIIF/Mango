import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

const dir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(dir, '../..');

export default defineConfig({
  plugins: [
    svelte({
      configFile: resolve(repoRoot, 'svelte.config.js'),
    }),
  ],
  server: {
    fs: {
      allow: [repoRoot],
    },
  },
});
