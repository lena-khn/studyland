import { renderToStaticMarkup } from 'react-dom/server';
import { writeFileSync } from 'node:fs';
import { CATALOG } from '@/engine/catalog';
import { ItemThumb } from '@/assets/registry';
import { MaterialDefs, FloorTileView, WallView, RoofView } from '@/assets/structure';
import { ItemArt } from '@/assets/registry';
import { iso } from '@/engine/iso';

const items = CATALOG.filter((i) => i.placement !== 'none');
const cells = items.map((i) => {
  const n = i.colors?.length ?? 1;
  const thumbs = Array.from({ length: Math.min(n, 3) }).map((_, k) => renderToStaticMarkup(<ItemThumb itemId={i.id} color={k} size={150} />)).join('');
  return `<div class="c"><div>${thumbs}</div><b>${i.id}</b></div>`;
});
// a small scene
const N = 4;
const scene = renderToStaticMarkup(
  <svg viewBox="-300 -260 600 460" width={900} height={690}>
    <MaterialDefs />
    {Array.from({ length: N * N }).map((_, k) => { const x = k % N, y = Math.floor(k / N); return <FloorTileView key={k} L={0} x={x} y={y} m={x < 2 ? 'floor-oak' : 'floor-pink-tile'} sideLeft={y === N - 1} sideRight={x === N - 1} outdoor={false} />; })}
    {Array.from({ length: N }).map((_, x) => <WallView key={'h' + x} L={0} dir="h" x={x} y={0} piece={{ m: x === 1 ? 'wall-peach-stripe' : 'wall-sage-leaf', open: x === 2 ? 'window-curtain' : undefined }} height={96} interior paint="paint-cream" />)}
    {Array.from({ length: N }).map((_, y) => <WallView key={'v' + y} L={0} dir="v" x={0} y={y} piece={{ m: 'wall-brick', open: y === 2 ? 'door-arch' : undefined }} height={96} interior paint="paint-cream" />)}
    {([['desk', 1, 0.1], ['chair', 1.5, 1.2], ['bookshelf', 0.1, 1], ['sofa', 2, 2.5], ['plant-monstera', 3, 0.2], ['rug-round', 1, 1.6]] as Array<[string, number, number]>).map(([id, x, y]) => { const [sx, sy] = iso(x, y, 10); return <g key={id} transform={`translate(${sx} ${sy})`}><ItemArt itemId={id} /></g>; })}
  </svg>,
);
const ext = renderToStaticMarkup(
  <svg viewBox="-260 -300 520 420" width={780} height={630}>
    <MaterialDefs />
    {Array.from({ length: 9 }).map((_, k) => { const x = k % 3, y = Math.floor(k / 3); return <FloorTileView key={k} L={0} x={x} y={y} m="floor-oak" sideLeft={y === 2} sideRight={x === 2} outdoor={false} />; })}
    {[0, 1, 2].map((x) => <WallView key={'f' + x} L={0} dir="h" x={x} y={3} piece={{ m: 'wall-cream', open: x === 1 ? 'door-wood' : x === 0 ? 'window-square' : 'window-arch' }} height={96} interior={false} paint="paint-pink" />)}
    {[0, 1, 2].map((y) => <WallView key={'s' + y} L={0} dir="v" x={3} y={y} piece={{ m: 'wall-cream', open: y === 1 ? 'window-round' : undefined }} height={96} interior={false} paint="paint-pink" />)}
    {Array.from({ length: 9 }).map((_, k) => { const x = k % 3, y = Math.floor(k / 3); return <RoofView key={'r' + k} L={0} x={x} y={y} piece={{ m: 'roof-terracotta', rot: 0 }} paint="paint-pink" openEnd={x === 2} span={[0, 3]} />; })}
    {[0, 1, 2].map((x) => <WallView key={'fe' + x} L={0} dir="h" x={x + 3.5} y={3.5} piece={{ m: 'wall-fence' }} height={22} interior={false} paint="paint-pink" />)}
  </svg>,
);
writeFileSync(process.argv[2] ?? 'gallery.html', `<html><body style="background:#f4f7ef;font:10px sans-serif"><style>.c{display:inline-block;margin:4px;border:1px solid #ddd;background:#fff}</style>${scene}${ext}<br/>${cells.join('')}</body></html>`);
