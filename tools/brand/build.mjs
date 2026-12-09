// Builds every brand image from the one logo: public/icon.svg (favicon),
// icon-192/512.png (PWA, maskable), apple-touch-icon.png and og-image.png.
// Run: node tools/brand/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { INK, PAPER, iconSvg, pandaFace } from './panda.mjs';

const out = (f) => new URL(`../../public/${f}`, import.meta.url);
writeFileSync(out('icon.svg'), iconSvg() + '\n');

const og = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <rect width="1200" height="630" fill="#fff6ee"/>
  <circle cx="1085" cy="105" r="70" fill="#ffeab0"/>
  <path d="M0 500 C 220 446, 420 462, 640 500 C 860 538, 1020 476, 1200 488 V630 H0Z" fill="#a9d98f" stroke="${INK}" stroke-width="5"/>
  <path d="M0 566 C 260 530, 520 546, 760 572 C 960 594, 1100 566, 1200 570 V630 H0Z" fill="#7cc36b" stroke="${INK}" stroke-width="5"/>
  <g transform="translate(245 280)"><circle r="140" fill="${INK}"/><g transform="translate(0 14) scale(2.45)">${pandaFace()}</g></g>
  <text x="430" y="268" font-family="Bricolage" font-size="124" font-weight="650" fill="${INK}" letter-spacing="-4">studyland</text>
  <text x="436" y="330" font-family="Figtree" font-size="36" font-weight="600" fill="#31403a">Build your little world,</text>
  <text x="436" y="374" font-family="Figtree" font-size="36" font-weight="600" fill="#31403a">one study session at a time.</text>
</svg>`;

// uses an installed Edge/Chrome so no browser download is needed
const font = (pkg, file) => readFileSync(new URL(`../../node_modules/@fontsource-variable/${pkg}/files/${file}`, import.meta.url)).toString('base64');
const fonts = `@font-face{font-family:Bricolage;src:url(data:font/woff2;base64,${font('bricolage-grotesque', 'bricolage-grotesque-latin-wght-normal.woff2')}) format('woff2');font-weight:200 800}
@font-face{font-family:Figtree;src:url(data:font/woff2;base64,${font('figtree', 'figtree-latin-wght-normal.woff2')}) format('woff2');font-weight:300 900}`;

const browser = await chromium.launch({ channel: process.env.BRAND_BROWSER ?? 'msedge' }).catch(() => chromium.launch({ channel: 'chrome' }));
const page = await browser.newPage();
async function png(svg, w, h, file) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<style>${fonts}html,body{margin:0;background:transparent}svg{display:block;width:${w}px;height:${h}px}</style>${svg}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out(file).pathname.replace(/^\/([A-Za-z]:)/, '$1'), omitBackground: true });
}
await png(iconSvg({ maskable: true }), 192, 192, 'icon-192.png');
await png(iconSvg({ maskable: true }), 512, 512, 'icon-512.png');
await png(iconSvg({ maskable: true }), 180, 180, 'apple-touch-icon.png');
await png(og, 1200, 630, 'og-image.png');
await browser.close();
console.log('brand images written; PAPER', PAPER);
