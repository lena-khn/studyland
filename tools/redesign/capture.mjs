/**
 * Before/after screenshots for design reviews.
 *
 *   node tools/redesign/capture.mjs <label> [baseUrl]
 *   ONLY=land,planner node tools/redesign/capture.mjs <label>   (a subset)
 *
 * Seeds a local test profile (onboarded, sample house) in a fresh browser
 * profile, then saves each main screen at 1280×800 (and a few at 390×844) to
 * docs/redesign/v2/<label>-<screen>.png. Uses the system Edge, so no
 * Playwright browser download is needed. Needs the dev server running.
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const label = process.argv[2] ?? 'shot';
const base = process.argv[3] ?? 'http://localhost:5173';
const out = resolve('docs/redesign/v2');
mkdirSync(out, { recursive: true });

const DESKTOP = [
  ['landing', '/'],
  ['pricing', '/pricing'],
  ['login', '/login'],
  ['land', '/app'],
  ['focus', '/app/focus'],
  ['town', '/app/town'],
  ['community', '/app/community'],
  ['planner', '/app/planner'],
  ['shop', '/app/shop'],
  ['stats', '/app/stats'],
  ['achievements', '/app/achievements'],
  ['avatar', '/app/avatar'],
  ['companions', '/app/companions'],
  ['plus', '/app/plus'],
  ['settings', '/app/settings'],
  ['profile', '/app/profile'],
  ['notifications', '/app/notifications'],
  ['legal', '/privacy'],
  ['notfound', '/nope'],
];
const MOBILE = [
  ['m-landing', '/'],
  ['m-land', '/app'],
  ['m-focus', '/app/focus'],
];

const browser = await chromium.launch({ channel: 'msedge' });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();

// seed: onboarded profile with the sample house (same as the dev-preview notes)
await page.goto(base + '/onboarding');
await page.waitForFunction(() => window.__slGame, null, { timeout: 60000 });
await page.evaluate(async () => {
  const g = window.__slGame.getState();
  if (!g.profile.onboarded) g.completeOnboarding({ displayName: 'Mira', goals: [], avatar: g.avatar, companion: 'panda', plotId: 1, ageGroup: 'adult' });
  const house = (await import('/src/features/house/demo.ts')).demoStages().at(-1);
  const { placedCounts } = await import('/src/engine/layout.ts');
  window.__slGame.getState().importState({ house, owned: placedCounts(house) });
  await new Promise((r) => setTimeout(r, 1200));
});

const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
async function shoot(name, path) {
  if (only && !only.has(name)) return;
  await page.goto(base + path);
  await page.waitForFunction(() => !document.querySelector('.bl-root, .sc-wrap'), null, { timeout: 30000 }).catch(() => undefined);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/${label}-${name}.png` });
  console.log('saved', `${label}-${name}.png`);
}

for (const [n, p] of DESKTOP) await shoot(n, p);
await page.setViewportSize({ width: 390, height: 844 });
for (const [n, p] of MOBILE) await shoot(n, p);
await browser.close();
