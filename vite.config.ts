/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

/** Social previews need absolute URLs: index.html's __SITE_URL__ becomes VITE_SITE_URL (default studyland.app). */
function siteUrl(mode: string): Plugin {
  const url = (loadEnv(mode, process.cwd(), 'VITE_').VITE_SITE_URL || 'https://studyland.app').replace(/\/$/, '');
  return { name: 'sl-site-url', transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', url) };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), siteUrl(mode)],
  resolve: {
    alias: [
      { find: /^@\//, replacement: fileURLToPath(new URL('./src/', import.meta.url)) },
      // the Edge Functions import supabase-js by URL; tests and tools/local-backend run them on the in-process database instead
      { find: /^https:\/\/esm\.sh\/@supabase\/supabase-js@.*$/, replacement: fileURLToPath(new URL('./supabase/tests/functions-db.ts', import.meta.url)) },
    ],
  },
  // Tailwind runs as a Vite plugin; an inline (empty) PostCSS config stops Vite from
  // picking up stray postcss configs in parent folders.
  css: { postcss: { plugins: [] } },
  // other sessions' git worktrees live under .claude/; watching their builds crashes the dev server
  server: { watch: { ignored: ['**/.claude/**', '**/dist/**'] } },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'supabase/tests/**/*.test.ts', 'supabase/functions/**/*.test.ts'],
    // supabase/tests boot an in-process Postgres and apply every migration
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
}));
