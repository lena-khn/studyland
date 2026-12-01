import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Lock, Search, Sparkles } from 'lucide-react';
import { CATALOG, CATEGORY_LABEL, type Category } from '@/engine/catalog';
import { placedCounts } from '@/engine/layout';
import { meetsRequirement, useGame } from '@/stores/game';
import { ItemThumb } from '@/assets/registry';
import { Button, EmptyState, Input, Tabs } from '@/components/ui';
import { CATEGORY_TINT, ChestArt, OwnershipPill, Swatches } from '@/features/shop/ShopBits';
import { cn } from '@/lib/utils';

type Filter = 'owned' | 'placed' | 'available' | 'locked';

export default function InventoryPage() {
  const owned = useGame((s) => s.owned);
  const house = useGame((s) => s.house);
  const xp = useGame((s) => s.wallet.xp);
  const companions = useGame((s) => s.companionsOwned);
  const [filter, setFilter] = useState<Filter>('owned');
  const [cat, setCat] = useState<Category | 'all'>('all');
  const [q, setQ] = useState('');
  /** Preview-only color variant per item. */
  const [tint, setTint] = useState<Record<string, number>>({});
  const counts = useMemo(() => placedCounts(house), [house]);

  const items = CATALOG.filter((i) => {
    if (cat !== 'all' && i.category !== cat) return false;
    if (q && !i.name.toLowerCase().includes(q.toLowerCase())) return false;
    const have = owned[i.id] ?? 0;
    const locked = !meetsRequirement(i.id, owned, xp).ok;
    if (filter === 'owned') return have > 0;
    if (filter === 'placed') return (counts[i.id] ?? 0) > 0;
    if (filter === 'available') return have === 0 && !locked;
    return locked && have === 0;
  });
  const cats = Array.from(new Set(CATALOG.map((i) => i.category)));
  const totalOwned = Object.values(owned).filter((n) => n > 0).length;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      {/* Treasure chest: a wooden lid strip over one panel with title, filters and aisles */}
      <section className="sl-surface overflow-hidden rounded-[var(--sl-r-sheet)]" aria-label="Sort your treasures">
        <div className="h-3 bg-[#e0ad7c] shadow-[inset_0_-3px_0_#b98458]" aria-hidden />
        <div className="flex gap-5 px-4 pb-4 pt-3 md:px-6">
          <div className="hidden shrink-0 flex-col items-center gap-1.5 self-center md:flex">
            <ChestArt size={108} />
            <span className="rounded-full bg-peach px-2.5 py-0.5 text-[11px] font-extrabold">{totalOwned} {totalOwned === 1 ? "kind" : "kinds"} of treasure</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="min-w-0 flex-1 max-sm:basis-full">
                <h1 className="sl-world-title text-left text-[1.6rem] leading-none md:text-[2rem]">Inventory</h1>
                <p className="mt-1.5 text-[0.95rem] font-semibold text-muted max-sm:hidden">Everything you own stays yours — placing stored pieces is free.</p>
              </div>
              <div className="flex gap-2">
                <Link to="/app/companions">
                  <Button variant="secondary" size="sm">
                    Companions · {companions.length}
                  </Button>
                </Link>
                <Link to="/app/build">
                  <Button size="sm">Place items</Button>
                </Link>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Tabs
                className="sl-noscrollbar max-sm:w-full max-sm:flex-nowrap max-sm:overflow-x-auto"
                label="Ownership filter"
                value={filter}
                onChange={setFilter}
                tabs={[
                  { id: 'owned', label: 'Owned' },
                  { id: 'placed', label: 'In my house' },
                  { id: 'available', label: 'To discover' },
                  { id: 'locked', label: 'Locked' },
                ]}
              />
              <label className="relative min-w-48 flex-1">
                <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rummage through your chest" aria-label="Search inventory" className="pl-10" />
              </label>
            </div>
          </div>
        </div>
        <div className="sl-noscrollbar flex gap-1 overflow-x-auto border-t border-line/70 px-3 py-2 md:px-5" role="group" aria-label="Inventory categories">
          {(['all', ...cats] as const).map((c) => {
            const on = cat === c;
            const icon = c === 'all' ? undefined : CATALOG.find((i) => i.category === c && !i.retired)?.id;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                aria-pressed={on}
                className={cn('flex shrink-0 items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-sm font-extrabold transition-colors duration-150', on ? 'bg-[#38a853] text-white shadow-[inset_0_-2px_0_#22733a]' : 'text-muted hover:bg-ink/[0.05] hover:text-ink')}
              >
                <span className={cn('grid h-7 w-7 place-items-center rounded-full', on ? 'bg-white' : 'bg-bg2')}>{icon ? <ItemThumb itemId={icon} size={24} /> : <Sparkles size={14} className="text-[#e5a92f]" />}</span>
                {c === 'all' ? 'All' : CATEGORY_LABEL[c]}
              </button>
            );
          })}
        </div>
      </section>

      {items.length === 0 ? (
        <EmptyState
          art={<ChestArt size={120} />}
          title={filter === 'owned' ? 'Your chest is waiting for its first treasure' : 'Nothing in this corner yet'}
          body={filter === 'owned' ? 'Finish a focus session, earn Study Points and pick up your first building materials.' : 'Try another filter — there’s plenty more to discover.'}
          action={
            <Link to="/app/shop">
              <Button>Visit the shop</Button>
            </Link>
          }
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((i) => {
            const have = owned[i.id] ?? 0;
            const placed = counts[i.id] ?? 0;
            const req = meetsRequirement(i.id, owned, xp);
            const t = tint[i.id] ?? 0;
            const stored = Math.max(0, have - placed);
            return (
              <li key={i.id}>
                <article className="sl-surface group flex h-full flex-col overflow-hidden p-2 transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:shadow-lift">
                  <div className="relative grid h-32 w-full place-items-center overflow-hidden rounded-[1.1rem]" style={{ background: CATEGORY_TINT[i.category] }}>
                    <span aria-hidden className="absolute inset-x-3 bottom-4 h-2 rounded-full bg-[#e7cfa6] shadow-[0_3px_0_#d4b483]" />
                    <span className={cn('relative -mt-2 transition-transform duration-300 ease-out', have === 0 && !req.ok ? 'opacity-55 grayscale-[.35]' : 'group-hover:-translate-y-1 group-hover:scale-105')}>
                      <ItemThumb itemId={i.id} color={t} size={104} />
                    </span>
                    {have > 0 && i.placement !== 'none' && (
                      <span className="absolute right-2 top-2 rounded-full bg-card/95 px-2 py-0.5 font-display text-sm font-semibold shadow-sm" aria-label={`${have} owned`}>
                        ×{have}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col px-1.5 pb-1 pt-2">
                    <h3 className="line-clamp-2 text-[0.95rem] leading-tight">{i.name}</h3>
                    <span className="mt-0.5 text-xs font-bold text-muted">{CATEGORY_LABEL[i.category]}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5 px-1.5 pb-1 pt-1">
                    {have > 0 ? (
                      i.placement === 'none' ? (
                        <OwnershipPill tone="owned">
                          <Check size={12} strokeWidth={3} /> {i.id === house.paint ? 'Equipped' : 'Unlocked'}
                        </OwnershipPill>
                      ) : (
                        <span className="text-xs font-extrabold text-muted">
                          <span className="text-leaf">{placed} placed</span> · {stored} stored
                        </span>
                      )
                    ) : req.ok ? (
                      <Link to="/app/shop" className="text-xs font-extrabold text-leaf hover:underline">
                        In the shop →
                      </Link>
                    ) : (
                      <OwnershipPill tone="locked">
                        <Lock size={11} /> {req.reason?.replace('Unlocks at level', 'Level')}
                      </OwnershipPill>
                    )}
                    {i.colors && i.colors.length > 1 && <Swatches label={`${i.name} color preview`} colors={i.colors.slice(0, 4)} value={t} onPick={(n) => setTint((m) => ({ ...m, [i.id]: n }))} size={14} />}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
