// node tools/redesign/filmstrip.mjs <path> <out.png> <period-seconds> [frames=8] [width=1200] [height=700] [clipJSON] [dpr=1]
// Pauses every SVG animation on the page, steps them through one cycle and
// lays the frames out as a grid so motion can be reviewed as a still.
import { chromium } from 'playwright';
const [, , path, out, period, n = '8', w = '1200', h = '700', clip, dpr = '1'] = process.argv;
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://localhost:5173' + path, { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
const frames = [];
for (let i = 0; i < +n; i++) {
  const t = 10 + (i * +period) / +n;
  await p.evaluate((t) => {
    document.querySelectorAll('svg').forEach((s) => {
      s.pauseAnimations();
      s.setCurrentTime(t);
    });
  }, t);
  await p.waitForTimeout(80);
  frames.push((await p.screenshot({ clip: clip ? JSON.parse(clip) : undefined })).toString('base64'));
}
const cols = Math.min(4, +n);
const html = `<body style="margin:0;background:#fff;font:14px sans-serif">
<div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px;padding:6px">
${frames.map((f, i) => `<div style="position:relative"><img style="width:100%;display:block;border:1px solid #ddd" src="data:image/png;base64,${f}"><span style="position:absolute;left:8px;top:6px;background:#222;color:#fff;padding:2px 6px;border-radius:4px">${i + 1}/${n}</span></div>`).join('')}
</div></body>`;
const q = await b.newPage({ viewport: { width: cols * 520, height: 400 } });
await q.setContent(html);
await q.waitForTimeout(300);
await q.screenshot({ path: out, fullPage: true });
console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no errors');
await b.close();
