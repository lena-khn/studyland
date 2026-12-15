/**
 * Opens the local production build in a real browser (installed Edge or Chrome), walks the main pages on
 * desktop, tablet and phone, and records screenshots, console errors, sideways overflow and load timings.
 *   node tools/local-backend/check.mjs [http://localhost:5193]
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:5193';
const API = 'http://localhost:54400';
const OUT = 'docs/release/after';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env.BROWSER ?? 'msedge' });
const report = { pages: [], vitals: [] };

async function session(who) {
  const r = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', body: JSON.stringify({ email: `${who}-tester@local.test` }) });
  return JSON.stringify(await r.json());
}
// SIZE=phone or ONLY=build,plus narrows the visit; SKIP_PAGES=1 measures loading only
const only = process.env.ONLY?.split(',');
const SIZES = { desktop: { width: 1366, height: 820 }, tablet: { width: 820, height: 1180 }, phone: { width: 390, height: 844 } };
const PAGES = {
  guest: [['landing', '/'], ['pricing', '/pricing'], ['onboarding', '/onboarding'], ['login', '/login'], ['signup', '/signup'], ['terms', '/terms'], ['privacy', '/privacy'], ['refunds', '/refunds'], ['not-found', '/nope']],
  plus: [['my-land', '/app'], ['build', '/app/build'], ['focus', '/app/focus'], ['companions', '/app/companions'], ['shared-home', '/app/community/home'], ['friends', '/app/community/friends'], ['rooms', '/app/community'], ['planner', '/app/planner'], ['progress', '/app/stats'], ['shop', '/app/shop'], ['exterior', '/app/exterior'], ['badges', '/app/achievements'], ['settings', '/app/settings'], ['subscription', '/app/settings/subscription'], ['plus', '/app/plus']],
  admin: [['insights', '/app/insights']],
};
for (const [size, viewport] of Object.entries(SIZES).filter(([s]) => !process.env.SKIP_PAGES && (!process.env.SIZE || process.env.SIZE === s)))
  for (const [who, pages] of Object.entries(PAGES)) {
    const ctx = await browser.newContext({ viewport, hasTouch: size === 'phone', isMobile: size === 'phone' });
    if (who !== 'guest') {
      const s = await session(who);
      await ctx.addInitScript((v) => localStorage.setItem('sb-localhost-auth-token', v), s);
    }
    const page = await ctx.newPage();
    let errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/WebSocket|realtime/i.test(m.text()) && errors.push(m.text()));
    for (const [name, path] of pages.filter(([n]) => !only || only.includes(n))) {
      errors = [];
      await page.goto(BASE + path, { waitUntil: 'load' });
      await page.waitForFunction(() => !document.querySelector('[aria-label="Loading StudyLand"]'), null, { timeout: 25000 }).catch(() => errors.push('loader still up after 25 s'));
      await page.waitForTimeout(name === 'landing' ? 4500 : 1800);
      const info = await page.evaluate(() => {
        const unnamed = [...document.querySelectorAll('button, a[href]')].filter((e) => e.checkVisibility?.() && !(e.getAttribute('aria-label') || e.textContent.trim() || e.getAttribute('title') || e.querySelector('[aria-label], title, img[alt]'))).length;
        return { at: location.pathname, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, unnamed, h1: document.querySelectorAll('h1').length };
      });
      await page.screenshot({ path: `${OUT}/${size}-${name}.jpg`, type: 'jpeg', quality: 72 });
      report.pages.push({ size, name, ...info, errors: [...new Set(errors)] });
      console.log(size, name, info.at, info.overflow > 0 ? `OVERFLOW ${info.overflow}` : '', info.unnamed ? `unnamed ${info.unnamed}` : '', [...new Set(errors)].join(' | ').slice(0, 200));
    }
    await ctx.close();
  }

// load timings: a fresh visit, then the same with a mid-range phone's CPU and a slow 4G line
for (const [label, cpu, net] of only ? [] : [['desktop', 1, null], ['phone, 4× slower CPU, slow 4G', 4, { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 }]])
  for (const path of ['/', '/pricing', '/onboarding']) {
    const ctx = await browser.newContext({ viewport: cpu > 1 ? SIZES.phone : SIZES.desktop });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    if (net) await cdp.send('Network.emulateNetworkConditions', net);
    if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    let bytes = 0;
    cdp.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength));
    await page.addInitScript(() => {
      window.__v = { lcp: 0, cls: 0 };
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__v.lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (window.__v.cls += e.value))).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(BASE + path, { waitUntil: 'load', timeout: 90000 });
    await page.waitForFunction(() => !document.querySelector('[aria-label="Loading StudyLand"]'), null, { timeout: 60000 }).catch(() => undefined);
    const usable = await page.evaluate(() => Math.round(performance.now()));
    await page.waitForTimeout(2500);
    const v = await page.evaluate(() => ({ lcp: Math.round(window.__v.lcp), cls: Number(window.__v.cls.toFixed(3)), fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0) }));
    report.vitals.push({ label, path, visit: 'first', ...v, usable, kb: Math.round(bytes / 1024) });
    await page.goto(BASE + path, { waitUntil: 'load', timeout: 90000 });
    await page.waitForFunction(() => !document.querySelector('[aria-label="Loading StudyLand"]'), null, { timeout: 60000 }).catch(() => undefined);
    const again = await page.evaluate(() => Math.round(performance.now()));
    await page.waitForTimeout(1500);
    const v2 = await page.evaluate(() => ({ lcp: Math.round(window.__v.lcp), cls: Number(window.__v.cls.toFixed(3)), fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0) }));
    report.vitals.push({ label, path, visit: 'return', ...v2, usable: again, kb: 0 });
    await ctx.close();
  }
await browser.close();
if (!only && !process.env.SIZE && !process.env.SKIP_PAGES) writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(report.pages.filter((p) => p.errors.length || p.overflow > 0 || p.unnamed).map((p) => JSON.stringify(p)).join('\n') || 'no page problems');
console.table(report.vitals);
