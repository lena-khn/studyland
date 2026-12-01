import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Lock, Search, Sparkles } from 'lucide-react';
import { CATALOG, CATEGORY_LABEL, getItem, type Category } from '@/engine/catalog';
import { placedCounts, wallKey } from '@/engine/layout';
import { emptyHouse, type HouseLayout } from '@/engine/types';
import { HouseScene } from '@/engine/HouseScene';
import { ItemThumb } from '@/assets/registry';
import { meetsRequirement, useGame } from '@/stores/game';
import { Button, EmptyState, Input, Modal, Pill } from '@/components/ui';
import { CATEGORY_TINT, MarketStallArt, OwnershipPill, PriceChip, StallAwning, Swatches } from '@/features/shop/ShopBits';
import { cn } from '@/lib/utils';

const CATS: Array<Category | 'all'> = ['all', 'furniture', 'kitchen', 'plant', 'lighting', 'rug', 'decor', 'garden', 'floor', 'wall', 'opening', 'roof', 'stairs', 'paint', 'upgrade'];
/** The first item of each aisle doubles as its little sign. */
const CAT_ICON: Partial<Record<Category, string>> = Object.fromEntries(
  CATS.filter((c): c is Category => c !== 'all').map((c) => [c, CATALOG.find((i) => i.category === c && !i.retired)?.id]),
);

/** Small sample room used to preview an item before buying. `color` only changes the preview variant. */
export function demoLayoutFor(itemId: string, color = 0): HouseLayout {
  const it = getItem(itemId);
  let h = emptyHouse(4);
  const floor = it?.category === 'floor' ? itemId : 'floor-oak';
  for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) if (!(it?.placement === 'outdoor' && y > 0)) h.floors[`0:${x},${y}`] = { m: floor };
  if (it?.placement === 'outdoor') h = { ...h, floors: {} };
  const wall = it?.category === 'wall' ? itemId : 'wall-cream';
  if (it?.placement !== 'outdoor') for (let i = 0; i < 4; i++) {
    h.walls[wallKey(0, 'h', i, 0)] = { m: wall };
    h.walls[wallKey(0, 'v', 0, i)] = { m: wall };
  }
  if (it?.placement === 'opening') h.walls[wallKey(0, 'h', 1, 0)] = { m: 'wall-cream', open: itemId };
  if (it?.placement === 'wall-decor') h.objects.push({ id: 'p', item: itemId, level: 0, x: 1, y: 0, rot: 0, color, wall: wallKey(0, 'h', 1, 0) });
  if (it?.placement === 'roof') for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) h.roofs[`0:${x},${y}`] = { m: itemId };
  if (it?.category === 'paint') h.paint = itemId;
  if (['floor', 'outdoor', 'any', 'rug'].includes(it?.placement ?? '') && it?.category !== 'stairs') h.objects.push({ id: 'p', item: itemId, level: 0, x: 1, y: 1, rot: 0, color });
  return h;
}

export default function ShopPage() {
  const owned = useGame((s) => s.owned);
  const house = useGame((s) => s.house);
  const wallet = useGame((s) => s.wallet);
  const buy = useGame((s) => s.buy);
  const [cat, setCat] = useState<Category | 'all'>('all');
  const [q, setQ] = useState('');
  const [showOwned, setShowOwned] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState<string | null>(null);
  /** Preview-only color variant per item (purchases are unaffected). */
  const [tint, setTint] = useState<Record<string, number>>({});
  const nav = useNavigate();
  const counts = useMemo(() => placedCounts(house), [house]);

  // Retired items (legacy square land upgrades) are no longer sold — land is bought in Build Mode → Land.
  const list = CATALOG.filter((i) => !i.retired && i.id !== 'paint-cream' && (cat === 'all' || i.category === cat) && (!q || i.name.toLowerCase().includes(q.toLowerCase())) && (!showOwned || owned[i.id]))
    // browse like a shop: cozy furniture at the front, building materials towards the back
    .sort((x, y) => CATS.indexOf(x.category) - CATS.indexOf(y.category));
  const d = detail ? getItem(detail) : undefined;
  const oneTime = d && (d.category === 'paint' || d.category === 'upgrade');
  const dReq = d ? meetsRequirement(d.id, owned, wallet.xp) : { ok: true };
  const open = (id: string) => {
    setDetail(id);
    setQty(1);
    setMsg(null);
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      {/* Shopfront: awning, stall, sign and the browsing counter in one piece */}
      <section className="sl-surface overflow-hidden rounded-[var(--sl-r-sheet)]" aria-label="Browse the shop">
        <StallAwning />
        <div className="flex gap-5 px-4 pb-4 pt-2 md:px-6">
          <div className="hidden shrink-0 self-center md:block">
            <MarketStallArt size={120} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="min-w-0 flex-1 max-sm:basis-full">
                <h1 className="sl-world-title text-left text-[1.6rem] leading-none md:text-[2rem]">The Little Shop</h1>
                <p className="mt-1.5 text-[0.95rem] font-semibold text-muted max-sm:hidden">Cozy finds for your home, paid for with Study Points.</p>
              </div>
              <Link to="/app/upgrades">
                <Button variant="secondary" size="sm">
                  Land & permits
                </Button>
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-52 flex-1">
                <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="What are you dreaming of?" aria-label="Search items" className="pl-10" />
              </label>
              <label className="flex h-11 cursor-pointer items-center gap-2 rounded-full bg-ink/[0.05] px-4 text-sm font-bold transition-colors hover:bg-ink/[0.08]">
                <input type="checkbox" checked={showOwned} onChange={(e) => setShowOwned(e.target.checked)} className="h-4 w-4 accent-[var(--sl-green)]" /> Owned only
              </label>
            </div>
          </div>
        </div>
        {/* aisles */}
        <div className="sl-noscrollbar flex gap-1 overflow-x-auto border-t border-line/70 px-3 py-2 md:px-5" role="group" aria-label="Shop categories">
          {CATS.map((c) => {
            const on = cat === c;
            const icon = c === 'all' ? undefined : CAT_ICON[c];
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                aria-pressed={on}
                className={cn(
                  'flex shrink-0 items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-sm font-extrabold transition-colors duration-150',
                  on ? 'bg-[#38a853] text-white shadow-[inset_0_-2px_0_#22733a]' : 'text-muted hover:bg-ink/[0.05] hover:text-ink',
                )}
              >
                <span className={cn('grid h-7 w-7 place-items-center rounded-full', on ? 'bg-white' : 'bg-bg2')}>
                  {icon ? <ItemThumb itemId={icon} size={24} /> : <Sparkles size={14} className="text-[#e5a92f]" />}
                </span>
                {c === 'all' ? 'Everything' : CATEGORY_LABEL[c]}
              </button>
            );
          })}
        </div>
      </section>

      {list.length === 0 ? (
        <EmptyState title="Nothing on the shelves for that" body="Try a different search or category — new treasures are always around the corner." />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {list.map((i) => {
            const req = meetsRequirement(i.id, owned, wallet.xp);
            const have = owned[i.id] ?? 0;
            const used = counts[i.id] ?? 0;
            const t = tint[i.id] ?? 0;
            const soldOut = (i.category === 'paint' || i.category === 'upgrade') && have > 0;
            return (
              <li key={i.id}>
                <article className={cn('sl-surface group relative flex h-full flex-col overflow-hidden p-2 transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:shadow-lift')}>
                  <button type="button" onClick={() => open(i.id)} className="flex flex-1 flex-col text-left" aria-label={`${i.name}, ${i.price} Study Points. Open details`}>
                    <div className="relative grid h-32 w-full place-items-center overflow-hidden rounded-[1.1rem]" style={{ background: CATEGORY_TINT[i.category] }}>
                      {/* little wooden shelf the item sits on */}
                      <span aria-hidden className="absolute inset-x-3 bottom-4 h-2 rounded-full bg-[#e7cfa6] shadow-[0_3px_0_#d4b483]" />
                      <span className={cn('relative -mt-2 transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-105', !req.ok && 'opacity-55 grayscale-[.35]')}>
                        <ItemThumb itemId={i.id} color={t} size={104} />
                      </span>
                      {have > 0 && (
                        <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-card/95 px-2 py-0.5 text-[11px] font-extrabold text-leaf shadow-sm">
                          <Check size={12} strokeWidth={3} />
                          {i.placement === 'none' ? 'Owned' : `${have - used > 0 ? `${have - used} spare` : 'All placed'}`}
                        </span>
                      )}
                      {!req.ok && (
                        <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-card/95 px-2 py-0.5 text-[11px] font-extrabold text-muted shadow-sm">
                          <Lock size={11} /> {req.reason?.replace('Unlocks at level', 'Level')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col px-1.5 pb-1 pt-2">
                      <h3 className="line-clamp-2 text-[0.95rem] leading-tight">{i.name}</h3>
                      <span className="mt-0.5 text-xs font-bold text-muted">{CATEGORY_LABEL[i.category]}</span>
                    </div>
                  </button>
                  <div className="flex items-center justify-between gap-2 px-1.5 pb-1 pt-1">
                    {soldOut ? <OwnershipPill tone="owned">Unlocked</OwnershipPill> : <PriceChip price={i.price} size="sm" suffix={i.placement !== 'none' && ['floor', 'wall', 'roof'].includes(i.category) ? '/pc' : undefined} />}
                    {i.colors && i.colors.length > 1 && <Swatches label={`${i.name} color preview`} colors={i.colors.slice(0, 4)} value={t} onPick={(n) => setTint((m) => ({ ...m, [i.id]: n }))} size={14} />}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
      <p className="sl-caption">Study Points are earned only by studying — they have no real-world value and can’t be bought.</p>

      <Modal open={!!d} onClose={() => setDetail(null)} title={d?.name ?? ''} wide>
        {d && (
          <div className="grid gap-5 md:grid-cols-2">
            <div className="flex flex-col gap-3">
              <div className="overflow-hidden rounded-[1.6rem] bg-sky/50 p-2 ring-1 ring-line/60">
                <HouseScene house={demoLayoutFor(d.id, tint[d.id] ?? 0)} view={d.category === 'roof' || d.category === 'paint' ? 'exterior' : 'interior'} wallMode="up" interactive={false} className="h-64 w-full" />
              </div>
              {d.colors && d.colors.length > 1 && (
                <div className="flex flex-col items-center gap-1.5 rounded-[1.4rem] bg-card p-3 shadow-soft ring-1 ring-line/60">
                  <span className="text-xs font-extrabold text-muted">Try a color</span>
                  <Swatches label={`${d.name} color preview`} colors={d.colors} value={tint[d.id] ?? 0} onPick={(n) => setTint((m) => ({ ...m, [d.id]: n }))} size={24} />
                </div>
              )}
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone="pink">{CATEGORY_LABEL[d.category]}</Pill>
                {(owned[d.id] ?? 0) > 0 && <OwnershipPill tone="owned">In your collection</OwnershipPill>}
              </div>
              <p className="text-muted">{d.blurb ?? 'A lovely addition to your home.'}</p>
              {d.size && <p className="text-sm">Footprint: {d.size[0]}×{d.size[1]} tiles{d.colors && d.colors.length > 1 ? ` · ${d.colors.length} colors` : ''}</p>}
              <p className="text-sm">
                You own <b>{owned[d.id] ?? 0}</b>
                {d.placement !== 'none' && (
                  <>
                    {' '}
                    (<b>{counts[d.id] ?? 0}</b> placed)
                  </>
                )}
                .
              </p>
              {!dReq.ok && (
                <p className="flex items-center gap-1.5 rounded-2xl bg-lav/50 px-3 py-2 text-sm font-bold">
                  <Lock size={14} /> {dReq.reason}
                </p>
              )}
              {!oneTime && (
                <label className="flex items-center gap-2 text-sm font-bold">
                  Quantity
                  <Input type="number" min={1} max={50} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} className="w-24" />
                </label>
              )}
              <div className="flex flex-wrap items-center gap-2 rounded-[1.4rem] bg-card p-3 shadow-soft ring-1 ring-line/60">
                <span className="font-display text-lg font-semibold">Total</span>
                <PriceChip price={d.price * (oneTime ? 1 : qty)} size="lg" />
                <span className="text-sm font-bold text-muted">(you have {wallet.points})</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="lg"
                  disabled={!dReq.ok || (oneTime && !!owned[d.id]) || wallet.points < d.price * (oneTime ? 1 : qty)}
                  onClick={() => {
                    const r = buy(d.id, qty);
                    setMsg(r.ok ? `Purchased! ${oneTime ? 'Unlocked.' : 'Find it in Build mode and your inventory.'}` : r.reason ?? 'Purchase failed');
                  }}
                >
                  Confirm purchase
                </Button>
                {d.placement !== 'none' && (
                  <Button size="lg" variant="secondary" onClick={() => nav('/app/build')}>
                    Try it in Build mode
                  </Button>
                )}
              </div>
              {wallet.points < d.price && <p className="text-sm text-muted">Not quite enough points yet — one more cozy focus session might do it!</p>}
              {msg && (
                <p className="flex items-center gap-1.5 rounded-2xl bg-mint px-3 py-2 text-sm font-bold" role="status">
                  <Sparkles size={15} /> {msg}
                </p>
              )}
              <p className="text-xs text-muted">Placing items in Build mode also buys them automatically after showing the cost. Moving items you own is always free.</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
