/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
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
    include: ['src/**/*.test.ts', 'supabase/tests/**/*.test.ts'],
    // supabase/tests boot an in-process Postgres and apply every migration
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
