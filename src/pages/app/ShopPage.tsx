import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Eye, Lock, Search, Sparkles } from 'lucide-react';
import { CATALOG, CATEGORY_LABEL, getItem, type Category } from '@/engine/catalog';
import { placedCounts, wallKey } from '@/engine/layout';
import { emptyHouse, type HouseLayout } from '@/engine/types';
import { HouseScene } from '@/engine/HouseScene';
import { ItemThumb } from '@/assets/registry';
import { meetsRequirement, useGame } from '@/stores/game';
import { Button, Card, EmptyState, Input, Modal, PageHeader, Pill } from '@/components/ui';
import { PointCoin } from '@/components/brand';
import { NavIcon } from '@/components/illustrations';
import { CategoryChips, MarketStallArt, OwnershipPill, PriceChip, StallAwning, Swatches } from '@/features/shop/ShopBits';

const CATS: Array<Category | 'all'> = ['all', 'furniture', 'kitchen', 'plant', 'lighting', 'rug', 'decor', 'garden', 'floor', 'wall', 'opening', 'roof', 'stairs', 'paint', 'upgrade'];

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
  const list = CATALOG.filter((i) => !i.retired && i.id !== 'paint-cream' && (cat === 'all' || i.category === cat) && (!q || i.name.toLowerCase().includes(q.toLowerCase())) && (!showOwned || owned[i.id]));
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
      <PageHeader mascot={{ who: 'llama', prop: 'bag' }}
        art={<NavIcon name="shop" size={40} />}
        title="The Little Shop"
        subtitle="Cozy finds for your home, paid for with Study Points you’ve grown by studying."
        actions={
          <Link to="/app/upgrades">
            <Button variant="secondary">Land & construction permits</Button>
          </Link>
        }
      />

      {/* Market stall: striped awning over the browsing counter */}
      <section className="overflow-hidden rounded-[2rem] bg-card shadow-soft ring-1 ring-line/70" aria-label="Browse the shop">
        <StallAwning />
        <div className="flex flex-col gap-4 p-5 pt-3 md:flex-row md:items-center">
          <div className="hidden shrink-0 md:block">
            <MarketStallArt size={128} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="relative min-w-52 flex-1">
                <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="What are you dreaming of?" aria-label="Search items" className="pl-10" />
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-full bg-ink/[0.05] px-3.5 py-2 text-sm font-bold">
                <input type="checkbox" checked={showOwned} onChange={(e) => setShowOwned(e.target.checked)} className="h-4 w-4 accent-[var(--sl-green)]" /> Owned only
              </label>
              <span className="flex items-center gap-1.5 rounded-full bg-butter px-3.5 py-2 font-display text-lg font-semibold shadow-[inset_0_-2px_0_rgba(242,189,75,.55)]">
                <PointCoin size={22} /> {wallet.points}
                <span className="sr-only">Study Points available</span>
              </span>
            </div>
            <CategoryChips label="Shop categories" value={cat} onChange={setCat} options={CATS.map((c) => ({ id: c, label: c === 'all' ? 'Everything' : CATEGORY_LABEL[c] }))} />
          </div>
        </div>
      </section>
      <p className="-mt-2 px-2 text-sm text-muted">Study Points are earned only by studying — they have no real-world value and can’t be bought.</p>

      {list.length === 0 ? (
        <EmptyState title="Nothing on the shelves for that" body="Try a different search or category — new treasures are always around the corner." />
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {list.map((i) => {
            const req = meetsRequirement(i.id, owned, wallet.xp);
            const have = owned[i.id] ?? 0;
            const used = counts[i.id] ?? 0;
            const t = tint[i.id] ?? 0;
            return (
              <li key={i.id}>
                <Card className="group flex h-full flex-col items-center gap-2 p-3 pb-4 text-center transition-all duration-200 hover:-translate-y-1 hover:shadow-lift">
                  <div className="relative grid h-36 w-full place-items-center rounded-[1.4rem] bg-pink/35">
                    <span className="transition-transform duration-300 group-hover:-rotate-2 group-hover:scale-105">
                      <ItemThumb itemId={i.id} color={t} size={120} />
                    </span>
                    {have > 0 && (
                      <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-brand text-[#1f3a2b] shadow-[0_2px_0_var(--sl-green-edge)]" aria-hidden>
                        <Check size={16} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 text-base leading-tight">{i.name}</h3>
                  <span className="text-xs font-bold text-muted">{CATEGORY_LABEL[i.category]}</span>
                  {i.colors && i.colors.length > 1 && <Swatches label={`${i.name} color preview`} colors={i.colors} value={t} onPick={(n) => setTint((m) => ({ ...m, [i.id]: n }))} size={16} />}
                  <PriceChip price={i.price} suffix={i.placement !== 'none' && ['floor', 'wall', 'roof'].includes(i.category) ? '/piece' : undefined} />
                  <div className="min-h-6">
                    {!req.ok ? (
                      <OwnershipPill tone="locked">
                        <Lock size={12} /> {req.reason}
                      </OwnershipPill>
                    ) : have > 0 ? (
                      <OwnershipPill tone="owned">{i.placement === 'none' ? 'Unlocked' : `Owned ${have} · placed ${used}`}</OwnershipPill>
                    ) : (
                      <OwnershipPill tone="available">Available</OwnershipPill>
                    )}
                  </div>
                  <div className="mt-auto flex w-full gap-1.5 pt-1">
                    <Button size="sm" variant="secondary" className="flex-1 justify-center" onClick={() => open(i.id)} aria-label={`Preview ${i.name}`}>
                      <Eye size={15} /> Peek
                    </Button>
                    <Button size="sm" className="flex-1 justify-center" disabled={!req.ok || ((i.category === 'paint' || i.category === 'upgrade') && have > 0)} onClick={() => open(i.id)}>
                      Buy
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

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
