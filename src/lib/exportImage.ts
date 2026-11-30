/** Render SVG scenes to branded PNGs entirely in the browser (no server, no uploads). */
import { SITE_URL } from '@/services/supabase';

function svgToImage(svg: SVGSVGElement, width: number, height: number): Promise<HTMLImageElement> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.querySelectorAll('[class*="anim-"]').forEach((n) => n.removeAttribute('class'));
  const xml = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const FONT = '"Nunito Variable", Nunito, ui-rounded, system-ui, sans-serif';

export interface CardOptions {
  title?: string;
  subtitle?: string;
  lines?: string[];
  name?: string | null;
  width?: number;
  height?: number;
}

/** One or more scenes side by side on a pastel card with StudyLand branding. */
export async function renderCard(svgs: SVGSVGElement[], opts: CardOptions = {}, captions?: string[]): Promise<Blob> {
  const W = opts.width ?? 1200;
  const H = opts.height ?? (opts.lines?.length ? 900 : 800);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#fde3ec');
  g.addColorStop(0.55, '#fff3e4');
  g.addColorStop(1, '#e7f3df');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // dotted paper
  ctx.fillStyle = 'rgba(89,72,63,0.06)';
  for (let x = 10; x < W; x += 22) for (let y = 10; y < H; y += 22) ctx.fillRect(x, y, 2, 2);

  ctx.fillStyle = '#59483f';
  ctx.font = `900 44px ${FONT}`;
  ctx.fillText(opts.title ?? 'My StudyLand home', 56, 88);
  if (opts.subtitle) {
    ctx.font = `700 24px ${FONT}`;
    ctx.fillStyle = '#8a776c';
    ctx.fillText(opts.subtitle, 56, 126);
  }

  const top = 150;
  const bottomPad = opts.lines?.length ? 230 : 110;
  const areaH = H - top - bottomPad;
  const n = svgs.length;
  const gap = 28;
  const cellW = (W - 112 - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const vb = svgs[i].viewBox.baseVal;
    const scale = Math.min(cellW / vb.width, areaH / vb.height);
    const w = vb.width * scale;
    const h = vb.height * scale;
    const x = 56 + i * (cellW + gap) + (cellW - w) / 2;
    const y = top + (areaH - h) / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    roundRect(ctx, 56 + i * (cellW + gap), top, cellW, areaH, 28);
    ctx.fill();
    const img = await svgToImage(svgs[i], Math.round(w * 2), Math.round(h * 2));
    ctx.drawImage(img, x, y, w, h);
    if (captions?.[i]) {
      ctx.font = `800 22px ${FONT}`;
      ctx.fillStyle = '#59483f';
      const tw = ctx.measureText(captions[i]).width;
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, 56 + i * (cellW + gap) + cellW / 2 - tw / 2 - 16, top + 14, tw + 32, 38, 19);
      ctx.fill();
      ctx.fillStyle = '#59483f';
      ctx.fillText(captions[i], 56 + i * (cellW + gap) + cellW / 2 - tw / 2, top + 40);
    }
  }

  if (opts.lines?.length) {
    ctx.font = `800 26px ${FONT}`;
    ctx.fillStyle = '#59483f';
    opts.lines.slice(0, 6).forEach((l, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      ctx.fillText(l, 56 + col * (W / 2 - 28), H - bottomPad + 44 + row * 44);
    });
  }

  // branding
  ctx.font = `900 26px ${FONT}`;
  ctx.fillStyle = '#e98aa9';
  ctx.fillText('StudyLand', 56, H - 44);
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = '#8a776c';
  const site = SITE_URL.replace(/^https?:\/\//, '');
  const right = opts.name ? `${opts.name} · ${site}` : site;
  ctx.fillText(right, W - 56 - ctx.measureText(right).width, H - 44);

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Export failed'))), 'image/png'));
}
