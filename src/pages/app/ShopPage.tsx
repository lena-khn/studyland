import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Lock, Search, Sparkles } from 'lucide-react';
import { CATALOG, CATEGORY_LABEL, getItem, isOneTime, type Category } from '@/engine/catalog';
import { MiniHouse } from '@/assets/miniHouse';
import { miniSpecFor } from '@/assets/registry';
import { placedCounts, wallKey } from '@/engine/layout';
import { emptyHouse, type HouseLayout } from '@/engine/types';
import { HouseScene } from '@/engine/HouseScene';
import { ItemThumb } from '@/assets/registry';
import { PlusBadge } from '@/features/plus/PlusMark';
import { plusGate, useHasPlus } from '@/stores/plus';
import { meetsRequirement, useGame } from '@/stores/game';
import { Button, Checkbox, EmptyState, Input, Modal, Pill } from '@/components/ui';
import { OwnershipPill, PriceChip, StallAwning, Swatches } from '@/features/shop/ShopBits';
import { CameoBack, CameoFront, EDGE } from '@/world/cameos';
import { cn } from '@/lib/utils';

const CATS: Array<Category | 'all'> = ['all', 'furniture', 'kitchen', 'plant', 'lighting', 'rug', 'decor', 'garden', 'floor', 'wall', 'opening', 'roof', 'roofcolor', 'facade', 'paint', 'exdecor', 'stairs', 'upgrade'];
const EXTERIOR_CATS = new Set<Category | 'all'>(['roof', 'roofcolor', 'facade', 'paint', 'exdecor', 'opening']);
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
  const hasPlus = useHasPlus();

  // Retired items (legacy square land upgrades) are no longer sold — land is bought in Build Mode → Land.
  const list = CATALOG.filter((i) => !i.retired && i.id !== 'paint-cream' && i.id !== 'facade-siding' && (cat === 'all' || i.category === cat) && (!q || i.name.toLowerCase().includes(q.toLowerCase())) && (!showOwned || owned[i.id]))
    // browse like a shop: cozy furniture at the front, building materials towards the back
    .sort((x, y) => CATS.indexOf(x.category) - CATS.indexOf(y.category));
  const d = detail ? getItem(detail) : undefined;
  const oneTime = d && isOneTime(d);
  const dReq = d ? meetsRequirement(d.id, owned, wallet.studyMin) : { ok: true };
  const open = (id: string) => {
    setDetail(id);
    setQty(1);
    setMsg(null);
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      {/* Shopfront: a painted sign, the shopkeeper leaning on the counter, the awning. */}
      <section className="relative" aria-label="Browse the shop">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2 px-1">
          <div className="min-w-0 flex-1 pb-2">
            <h1 className="sl-world-title text-left text-display leading-none md:text-hero">The Little Shop</h1>
            <p className="mt-2 w-fit rounded-full bg-card/95 px-3 py-1 text-small font-bold text-muted shadow-[var(--sl-surface-ring)]">Welcome in! Browse at your own pace.</p>
          </div>
          {/* shopkeeper: peeks over the awning below, holding a shopping bag */}
          <div className="pointer-events-none relative hidden h-[96px] w-[140px] sm:block" aria-hidden>
            <svg viewBox="-120 -235 240 165" className="absolute -bottom-[11px] right-0 h-[100px] overflow-visible">
              <defs>
                <clipPath id="shop-counter">
                  <rect x={-140} y={-260} width={280} height={260 + EDGE} />
                </clipPath>
              </defs>
              <g clipPath="url(#shop-counter)">
                <CameoBack spec={{ who: 'panda', prop: 'bag' }} />
              </g>
              <CameoFront spec={{ who: 'panda', prop: 'bag' }} />
            </svg>
          </div>
        </div>

        <div className="overflow-hidden rounded-sheet shadow-[var(--sl-surface-ring),var(--sl-float)]">
          <StallAwning />
          {/* counter: search, "mine only" and the aisles */}
          <div className="flex flex-col gap-3 bg-card px-3 pb-3 pt-2 md:px-5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-52 flex-1">
                <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="What are you dreaming of?" aria-label="Search items" className="pl-10" />
              </label>
              <Checkbox checked={showOwned} onChange={setShowOwned} label="Mine only" className="h-11 items-center rounded-full bg-ink/[0.05] px-4 font-bold transition-colors hover:bg-ink/[0.08] [&>span:first-child]:mt-0" />
              <Link to="/app/upgrades" className="flex h-11 items-center rounded-full px-3 text-sm font-bold text-muted transition-colors hover:bg-ink/[0.05] hover:text-ink">
                Land &amp; permits →
              </Link>
            </div>
            <div className="sl-noscrollbar -mx-1 flex gap-1 overflow-x-auto px-1" role="group" aria-label="Shop aisles">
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
                      on ? 'bg-inkfill text-on-ink shadow-[var(--sl-drop-sm)]' : 'text-muted hover:bg-ink/[0.05] hover:text-ink',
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
          </div>

          {EXTERIOR_CATS.has(cat) && (
            <Link to="/app/exterior" className="mx-3 mt-3 flex items-center justify-between gap-3 rounded-tile bg-accent-soft px-4 py-2.5 text-sm font-bold text-accent-ink shadow-[var(--sl-surface-ring)] transition-transform hover:-translate-y-0.5 md:mx-6">
              <span>Try roofs, colours, walls and trim on your own house in the Exterior Studio.</span>
              <span className="shrink-0">Open studio →</span>
            </Link>
          )}
          {/* the shop wall: striped wallpaper and long wooden shelves with things standing on them */}
          <div className="sl-shop-wall px-3 pb-2 pt-5 md:px-6">
            {list.length === 0 ? (
              <div className="py-6">
                <EmptyState title="Nothing on the shelves for that" body="Try a different search or aisle — new treasures are always around the corner." />
              </div>
            ) : (
              <ul className="sl-shelves grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {list.map((i, idx) => {
                  const req = meetsRequirement(i.id, owned, wallet.studyMin);
                  const have = owned[i.id] ?? 0;
                  const used = counts[i.id] ?? 0;
                  const t = tint[i.id] ?? 0;
                  const soldOut = isOneTime(i) && have > 0;
                  return (
                    <li key={i.id} className="group relative flex flex-col items-center">
                      <button type="button" onClick={() => open(i.id)} className="flex w-full flex-col items-center rounded-tile outline-offset-4" aria-label={`${i.name}, ${i.price} Study Points${!req.ok ? `, ${req.reason}` : ''}. Open details`}>
                        {/* item standing on the shelf */}
                        <span className="relative grid h-[7rem] w-full place-items-end justify-center">
                          <span className={cn('relative -mb-1 transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.06]', !req.ok && !req.plus && 'opacity-50 grayscale-[.5]')}>
                            <ItemThumb itemId={i.id} color={t} size={104} />
                          </span>
                          {i.plus && <PlusBadge className="absolute left-3 top-1" locked={!hasPlus && !(have > 0)} />}
                          {have > 0 && (
                            <span className="absolute right-3 top-1 grid h-6 w-6 place-items-center rounded-full bg-accent text-white shadow-[0_2px_0_var(--sl-accent-edge)]" title={i.placement === 'none' ? 'Owned' : have - used > 0 ? `${have - used} spare` : 'All placed'}>
                              <Check size={14} strokeWidth={3.5} />
                              <span className="sr-only">Owned</span>
                            </span>
                          )}
                        </span>
                        {/* paper price tag hanging from the shelf edge on a string */}
                        <span className={cn('relative mt-[0.95rem] flex flex-col items-center transition-transform duration-300 ease-out group-hover:rotate-0', idx % 2 ? 'rotate-[2.5deg]' : '-rotate-[2deg]')}>
                          <span aria-hidden className="h-2.5 w-px bg-[#b08a5a]" />
                          <span className={cn('flex items-center gap-1 rounded-[0.6rem] px-2.5 py-1 text-sm font-extrabold shadow-[0_2px_0_rgba(120,90,50,.18)]', soldOut ? 'bg-accent-soft text-accent-ink' : !req.ok && !req.plus ? 'bg-[#efeaf8] text-[#5b4f7a]' : 'bg-[#fffdf7] text-[#39473e]')}>
                            {soldOut ? (
                              <>
                                <Check size={13} strokeWidth={3} /> Yours
                              </>
                            ) : !req.ok && !req.plus ? (
                              <>
                                <Lock size={12} /> {req.reason?.replace('Unlocks at ', '').replace(/\.$/, '')}
                              </>
                            ) : (
                              <PriceChip price={i.price} size="sm" className="!bg-transparent !p-0 !text-[#39473e] !shadow-none" suffix={i.placement !== 'none' && ['floor', 'wall', 'roof'].includes(i.category) ? '/pc' : undefined} />
                            )}
                          </span>
                          <span className="mt-1 line-clamp-1 max-w-[9.5rem] text-center text-label font-bold leading-tight text-ink/80">{i.name}</span>
                        </span>
                      </button>
                      {i.colors && i.colors.length > 1 && (
                        <div className="absolute left-1 top-1 opacity-0 transition-opacity duration-200 group-focus-within:opacity-100 group-hover:opacity-100">
                          <Swatches label={`${i.name} color preview`} colors={i.colors.slice(0, 4)} value={t} onPick={(n) => setTint((m) => ({ ...m, [i.id]: n }))} size={13} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>
      <p className="sl-caption">Study Points are earned only by studying — they have no real-world value and can’t be bought.</p>

      <Modal open={!!d} onClose={() => setDetail(null)} title={d?.name ?? ''} wide>
        {d && (
          <div className="grid gap-5 md:grid-cols-2">
            <div className="flex flex-col gap-3">
              <div className="overflow-hidden rounded-card bg-sky/50 p-2 ring-1 ring-line/60">
                {miniSpecFor(d.id) ? (
                  <MiniHouse spec={miniSpecFor(d.id)!} className="h-64 w-full" title={d.name} />
                ) : (
                  <HouseScene house={demoLayoutFor(d.id, tint[d.id] ?? 0)} view={d.category === 'roof' ? 'exterior' : 'interior'} wallMode="up" interactive={false} className="h-64 w-full" />
                )}
              </div>
              {d.colors && d.colors.length > 1 && (
                <div className="flex flex-col items-center gap-1.5 rounded-card bg-card p-3 shadow-soft ring-1 ring-line/60">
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
              {!dReq.ok && !('plus' in dReq && dReq.plus) && (
                <p className="flex items-center gap-1.5 rounded-2xl bg-lav/50 px-3 py-2 text-sm font-bold">
                  <Lock size={14} /> {dReq.reason}
                </p>
              )}
              {d.plus && !hasPlus && (
                <div className="flex flex-wrap items-center gap-3 rounded-tile bg-[color-mix(in_srgb,var(--sl-honey)_18%,var(--sl-card))] px-3.5 py-3 shadow-[0_0_0_1.5px_var(--sl-outline)]">
                  <PlusBadge size={26} locked />
                  <p className="min-w-[10rem] flex-1 text-sm">
                    <b>{d.name}</b> is part of a StudyLand Plus collection. With Plus you buy it with Study Points, like everything else.
                  </p>
                  <Button size="sm" onClick={() => plusGate('item', d.id, { title: d.name, preview: <ItemThumb itemId={d.id} color={tint[d.id] ?? 0} size={220} /> })}>
                    unlock with plus
                  </Button>
                </div>
              )}
              {!oneTime && (
                <label className="flex items-center gap-2 text-sm font-bold">
                  Quantity
                  <Input type="number" min={1} max={50} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} className="w-24" />
                </label>
              )}
              <div className="flex flex-wrap items-center gap-2 rounded-card bg-card p-3 shadow-soft ring-1 ring-line/60">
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
