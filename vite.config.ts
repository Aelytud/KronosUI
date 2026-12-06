import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { mockApi } from './mock/plugin.ts';

export default defineConfig({
  plugins: [tailwindcss(), sveltekit(), mockApi()],
  server: {
    watch: {
      ignored: ['**/build/**', '**/dist/**', '**/.local-pkgs/**']
    }
  }
});
