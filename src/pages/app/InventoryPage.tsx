import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Lock, Search, Sparkles } from 'lucide-react';
import { CATALOG, CATEGORY_LABEL, type Category } from '@/engine/catalog';
import { placedCounts } from '@/engine/layout';
import { meetsRequirement, useGame } from '@/stores/game';
import { ItemThumb } from '@/assets/registry';
import { Button, EmptyState, Input, Tabs } from '@/components/ui';
import { ChestArt, OwnershipPill, Swatches } from '@/features/shop/ShopBits';
import { cn } from '@/lib/utils';

type Filter = 'owned' | 'placed' | 'available' | 'locked';

export default function InventoryPage() {
  const owned = useGame((s) => s.owned);
  const house = useGame((s) => s.house);
  const studyMin = useGame((s) => s.wallet.studyMin);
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
    const locked = !meetsRequirement(i.id, owned, studyMin).ok;
    if (filter === 'owned') return have > 0;
    if (filter === 'placed') return (counts[i.id] ?? 0) > 0;
    if (filter === 'available') return have === 0 && !locked;
    return locked && have === 0;
  });
  const cats = Array.from(new Set(CATALOG.map((i) => i.category)));
  const totalOwned = Object.values(owned).filter((n) => n > 0).length;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      {/* One storeroom: title + filters on top, then the shelves themselves are the content (no card per item). */}
      <section className="sl-surface overflow-hidden rounded-sheet" aria-labelledby="storage-title">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 pb-3 pt-4 md:px-6">
          <span className="hidden shrink-0 md:block" aria-hidden>
            <ChestArt size={72} />
          </span>
          <div className="min-w-0 flex-1 max-sm:basis-full">
            <h1 id="storage-title" className="font-display text-title font-semibold leading-none md:text-display">Storage</h1>
            <p className="mt-1.5 text-small text-muted">
              {totalOwned} {totalOwned === 1 ? 'kind' : 'kinds'} of treasure · placing stored pieces is always free.
            </p>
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
        <div className="flex flex-wrap items-center gap-2 px-4 pb-3 md:px-6">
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
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search storage" aria-label="Search storage" className="pl-10" />
          </label>
        </div>
        <div className="sl-noscrollbar flex gap-1 overflow-x-auto border-t border-line/70 px-3 py-2 md:px-5" role="group" aria-label="Storage categories">
          {(['all', ...cats] as const).map((c) => {
            const on = cat === c;
            const icon = c === 'all' ? undefined : CATALOG.find((i) => i.category === c && !i.retired)?.id;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                aria-pressed={on}
                className={cn('flex shrink-0 items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-sm font-extrabold transition-colors duration-150', on ? 'bg-inkfill text-on-ink shadow-[var(--sl-drop-sm)]' : 'text-muted hover:bg-ink/[0.05] hover:text-ink')}
              >
                <span className={cn('grid h-7 w-7 place-items-center rounded-full', on ? 'bg-white' : 'bg-bg2')}>{icon ? <ItemThumb itemId={icon} size={24} /> : <Sparkles size={14} className="text-[#e5a92f]" />}</span>
                {c === 'all' ? 'All' : CATEGORY_LABEL[c]}
              </button>
            );
          })}
        </div>

        <div className="sl-shop-wall px-3 pb-2 pt-5 md:px-6">
          {items.length === 0 ? (
            <div className="py-6">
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
            </div>
          ) : (
            <ul className="sl-shelves grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {items.map((i) => {
                const have = owned[i.id] ?? 0;
                const placed = counts[i.id] ?? 0;
                const req = meetsRequirement(i.id, owned, studyMin);
                const t = tint[i.id] ?? 0;
                const stored = Math.max(0, have - placed);
                const dim = have === 0 && !req.ok;
                return (
                  <li key={i.id} className="group relative flex flex-col items-center">
                    {/* item standing on the plank */}
                    <span className="relative grid h-[7rem] w-full place-items-end justify-center">
                      <span className={cn('relative -mb-1 transition-transform duration-300 ease-out', dim ? 'opacity-50 grayscale-[.5]' : 'group-hover:-translate-y-1.5 group-hover:scale-[1.06]')}>
                        <ItemThumb itemId={i.id} color={t} size={100} />
                      </span>
                      {have > 0 && i.placement !== 'none' && (
                        <span className="absolute right-[18%] top-1 rounded-full bg-card px-2 py-0.5 font-display text-sm font-semibold shadow-[var(--sl-surface-ring)]" aria-label={`${have} owned`}>
                          ×{have}
                        </span>
                      )}
                    </span>
                    <h3 className="mt-3 line-clamp-1 max-w-[11rem] px-1 text-center text-small leading-tight">{i.name}</h3>
                    <div className="mt-1 flex items-center justify-center gap-2">
                      {have > 0 ? (
                        i.placement === 'none' ? (
                          <OwnershipPill tone="owned">
                            <Check size={12} strokeWidth={3} /> {i.id === house.paint ? 'Equipped' : 'Unlocked'}
                          </OwnershipPill>
                        ) : (
                          <span className="text-xs font-extrabold text-muted">
                            <span className="text-accent-ink">{placed} placed</span> · {stored} stored
                          </span>
                        )
                      ) : req.ok ? (
                        <Link to="/app/shop" className="text-xs font-extrabold text-accent-ink hover:underline">
                          In the shop →
                        </Link>
                      ) : (
                        <OwnershipPill tone="locked">
                          <Lock size={11} /> {req.reason?.replace('Unlocks at ', '').replace(/\.$/, '')}
                        </OwnershipPill>
                      )}
                    </div>
                    {i.colors && i.colors.length > 1 && (
                      <div className="mt-1.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 max-md:opacity-100">
                        <Swatches label={`${i.name} color preview`} colors={i.colors.slice(0, 4)} value={t} onPick={(n) => setTint((m) => ({ ...m, [i.id]: n }))} size={14} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
