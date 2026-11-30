import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Search } from 'lucide-react';
import { CATALOG, CATEGORY_LABEL, type Category } from '@/engine/catalog';
import { placedCounts } from '@/engine/layout';
import { meetsRequirement, useGame } from '@/stores/game';
import { ItemThumb } from '@/assets/registry';
import { Button, Card, EmptyState, Input, PageHeader, Tabs } from '@/components/ui';
import { NavIcon } from '@/components/illustrations';
import { CategoryChips, ChestArt, OwnershipPill, Swatches } from '@/features/shop/ShopBits';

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
      <PageHeader mascot={{ who: 'panda', prop: 'box' }}
        art={<NavIcon name="inventory" size={40} />}
        title="Inventory"
        subtitle="Your treasure chest. Everything you own stays yours forever — stored pieces can be placed again for free."
        actions={
          <>
            <Link to="/app/build">
              <Button>Place items</Button>
            </Link>
            <Link to="/app/companions">
              <Button variant="secondary">Companions ({companions.length})</Button>
            </Link>
          </>
        }
      />

      {/* Wooden chest lid: filters live on a warm wood-trimmed panel */}
      <section className="overflow-hidden rounded-[2rem] bg-card shadow-soft ring-1 ring-line/70" aria-label="Sort your treasures">
        <div className="h-3 bg-[#e0ad7c] shadow-[inset_0_-3px_0_#b98458]" aria-hidden />
        <div className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
          <div className="hidden shrink-0 flex-col items-center gap-1 md:flex">
            <ChestArt size={118} />
            <span className="rounded-full bg-peach px-3 py-0.5 text-xs font-extrabold">{totalOwned} kinds of treasure</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Tabs
                label="Ownership filter"
                value={filter}
                onChange={setFilter}
                tabs={[
                  { id: 'owned', label: 'Owned' },
                  { id: 'placed', label: 'In my house' },
                  { id: 'available', label: 'Available to buy' },
                  { id: 'locked', label: 'Locked' },
                ]}
              />
              <label className="relative min-w-48 flex-1">
                <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rummage through your chest" aria-label="Search inventory" className="pl-10" />
              </label>
            </div>
            <CategoryChips label="Inventory categories" tone="bg-peach" value={cat} onChange={setCat} options={(['all', ...cats] as const).map((c) => ({ id: c, label: c === 'all' ? 'All' : CATEGORY_LABEL[c] }))} />
          </div>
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
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((i) => {
            const have = owned[i.id] ?? 0;
            const placed = counts[i.id] ?? 0;
            const req = meetsRequirement(i.id, owned, xp);
            const t = tint[i.id] ?? 0;
            return (
              <li key={i.id}>
                <Card className="group flex h-full flex-col items-center gap-2 p-3 pb-4 text-center transition-all duration-200 hover:-translate-y-1 hover:shadow-lift">
                  <div className="grid h-32 w-full place-items-center rounded-[1.4rem] bg-peach/40">
                    <span className={have === 0 && !req.ok ? 'opacity-50 grayscale-[0.4]' : 'transition-transform duration-300 group-hover:rotate-2 group-hover:scale-105'}>
                      <ItemThumb itemId={i.id} color={t} size={104} />
                    </span>
                  </div>
                  <h3 className="mt-1 text-base leading-tight">{i.name}</h3>
                  <span className="text-xs font-bold text-muted">{CATEGORY_LABEL[i.category]}</span>
                  {i.colors && i.colors.length > 1 && <Swatches label={`${i.name} color preview`} colors={i.colors} value={t} onPick={(n) => setTint((m) => ({ ...m, [i.id]: n }))} size={16} />}
                  <div className="mt-auto flex flex-wrap justify-center gap-1">
                    {have > 0 ? (
                      i.placement === 'none' ? (
                        <OwnershipPill tone="owned">Unlocked{i.id === house.paint ? ' · equipped' : ''}</OwnershipPill>
                      ) : (
                        <>
                          <OwnershipPill tone="owned">{have} owned</OwnershipPill>
                          <OwnershipPill tone="available">
                            {placed} placed · {Math.max(0, have - placed)} stored
                          </OwnershipPill>
                        </>
                      )
                    ) : req.ok ? (
                      <OwnershipPill tone="available">Available to purchase</OwnershipPill>
                    ) : (
                      <OwnershipPill tone="locked">
                        <Lock size={12} /> Locked: {req.reason}
                      </OwnershipPill>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
