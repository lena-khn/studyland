/**
 * Exterior Studio: dress the outside of your own house. Seven independent
 * choices — paint, wall material, roof style, roof colour, doors, windows and
 * decorations — previewed live on the real house before anything is bought.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, Check, Eye, Hammer, Lock, Sparkles } from 'lucide-react';
import { CATALOG, getItem, type CatalogItem } from '@/engine/catalog';
import { placedCounts } from '@/engine/layout';
import { exteriorOf, type HouseLayout } from '@/engine/types';
import { HouseScene } from '@/engine/HouseScene';
import { MiniHouse, type MiniHouseSpec } from '@/assets/miniHouse';
import { miniSpecFor, variantColor } from '@/assets/registry';
import { ROOF_COLORS, roofStyle } from '@/assets/roofs';
import { PlusBadge } from '@/features/plus/PlusMark';
import { PriceChip } from '@/features/shop/ShopBits';
import { demoStages } from '@/features/house/demo';
import { exteriorOpenings, hasExterior, isEquipped, openingKind, withChoice, type ExteriorChoice } from '@/features/exterior/apply';
import { openLimit, plusGate, startUse, useAllowance, useHasPlus, usePlus } from '@/stores/plus';
import { TrialChip } from '@/features/plus/TrialChip';
import { meetsRequirement, useGame } from '@/stores/game';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

type Tab = ExteriorChoice['category'];
const TABS: Array<{ id: Tab; label: string; hint: string }> = [
  { id: 'roof', label: 'Roof styles', hint: 'Shape, pitch and material. Restyles every pitched roof tile.' },
  { id: 'roofcolor', label: 'Roof colours', hint: 'One colour for every roof, whatever its style.' },
  { id: 'paint', label: 'Exterior paint', hint: 'Colours siding, plaster and battens; becomes the mortar on brick and stone.' },
  { id: 'facade', label: 'Wall materials', hint: 'What the outside walls are made of.' },
  { id: 'door', label: 'Doors', hint: 'Swaps every outside door. Pick a colour on the card.' },
  { id: 'window', label: 'Windows', hint: 'Swaps every outside window. Pick a colour on the card.' },
  { id: 'exdecor', label: 'Decorations', hint: 'Switch architectural details on and off.' },
];

/** A roof-colour entry for "use each style's own colour". */
const STYLE_COLOUR: CatalogItem = { id: 'roofc-none', name: 'Style colour', category: 'roofcolor', price: 0, placement: 'none' };

function itemsFor(tab: Tab): CatalogItem[] {
  if (tab === 'door' || tab === 'window') return CATALOG.filter((i) => i.category === 'opening' && openingKind(i.id) === tab);
  if (tab === 'roof') return CATALOG.filter((i) => i.category === 'roof' && !i.retired && i.id !== 'roof-flat');
  const list = CATALOG.filter((i) => i.category === tab && !i.retired);
  return tab === 'roofcolor' ? [STYLE_COLOUR, ...list] : list;
}

/** The reference cottage dressed like the house, so every thumbnail shows the option in context. */
function contextSpec(h: HouseLayout): MiniHouseSpec {
  const pitched = Object.values(h.roofs).filter((r) => r.m !== 'roof-flat');
  const tally = new Map<string, number>();
  pitched.forEach((r) => tally.set(r.m, (tally.get(r.m) ?? 0) + 1));
  const roof = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'roof-terracotta';
  const first = (kind: 'door' | 'window', fallback: string) => {
    const k = exteriorOpenings(h, kind)[0];
    return k ? { id: h.walls[k].open!, color: h.walls[k].oc ?? 0 } : { id: fallback, color: 0 };
  };
  return { exterior: exteriorOf(h), roof, door: first('door', 'door-wood'), window: first('window', 'window-square') };
}

export default function ExteriorPage() {
  const house = useGame((s) => s.house);
  const owned = useGame((s) => s.owned);
  const wallet = useGame((s) => s.wallet);
  const buy = useGame((s) => s.buy);
  const setExterior = useGame((s) => s.setExterior);
  const commitHouse = useGame((s) => s.commitHouse);
  const hasPlus = useHasPlus();
  const reduced = useReducedMotion();
  // trying a Plus piece on your own house uses one of the free previews; once opened it stays open
  const opened = usePlus((s) => s.access['exterior-previews']?.refs);
  const previews = useAllowance('exterior-previews');
  const [asking, setAsking] = useState(false);

  const [tab, setTab] = useState<Tab>('roof');
  const [choice, setChoice] = useState<ExteriorChoice | null>(null);
  const [swatch, setSwatch] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [pulse, setPulse] = useState(0);

  const own = hasExterior(house);
  const sample = useMemo(() => demoStages()[4], []);
  // the sample cottage wears the player's own exterior choices
  const base = own ? house : { ...sample, paint: house.paint, facade: house.facade, roofColor: house.roofColor, decor: house.decor };
  // (the sample cottage, before there is a house, is always free to dress up)
  const held = own && !!choice && !!getItem(choice.id)?.plus && !hasPlus && !owned[choice.id] && !opened?.[choice.id];
  const preview = choice && !held ? withChoice(base, choice) : base;
  const ctx = useMemo(() => contextSpec(base), [base]);
  const items = itemsFor(tab);
  const info = TABS.find((t) => t.id === tab)!;

  const choiceFor = (i: CatalogItem): ExteriorChoice => ({ category: tab, id: i.id, color: tab === 'door' || tab === 'window' ? swatch[i.id] ?? 0 : undefined });
  const thumbSpec = (i: CatalogItem): MiniHouseSpec => {
    if (tab === 'door') return { ...ctx, door: { id: i.id, color: swatch[i.id] ?? 0 } };
    if (tab === 'window') return { ...ctx, window: { id: i.id, color: swatch[i.id] ?? 0 } };
    if (tab === 'roofcolor' && i.id === 'roofc-none') return { ...ctx, exterior: { ...ctx.exterior, roofColor: undefined } };
    if (tab === 'exdecor') return { ...ctx, exterior: { ...ctx.exterior, decor: [i.id] } };
    return miniSpecFor(i.id, ctx) ?? ctx;
  };

  /** Points still to pay: one-time unlocks, or the roof tiles / doors / windows you don't own yet. */
  const costOf = (c: ExteriorChoice): number => {
    const item = getItem(c.id);
    if (!item || c.id === 'roofc-none') return 0;
    if (c.category === 'roof' || c.category === 'door' || c.category === 'window') {
      if (!own) return 0;
      const used = placedCounts(withChoice(house, c));
      return Math.max(0, (used[c.id] ?? 0) - (owned[c.id] ?? 0)) * item.price;
    }
    return owned[c.id] || item.price === 0 ? 0 : item.price;
  };
  const blockedFor = (c: ExteriorChoice): string | null => {
    if (c.category === 'roof' && (!own || !Object.values(house.roofs).some((r) => r.m !== 'roof-flat'))) return 'Add a pitched roof in Build mode first.';
    if ((c.category === 'door' || c.category === 'window') && (!own || exteriorOpenings(house, c.category).length === 0)) return `Place an outside ${c.category} in Build mode first.`;
    return null;
  };

  const needsPreview = (id: string) => own && !!getItem(id)?.plus && !hasPlus && !owned[id] && !opened?.[id];
  const tryOn = async (c: ExteriorChoice) => {
    const item = getItem(c.id)!;
    setAsking(true);
    await startUse('exterior-previews', { ref: c.id, title: item.name, preview: <MiniHouse spec={thumbSpec(item)} className="h-56 w-56" /> });
    setAsking(false);
  };

  const apply = (c: ExteriorChoice) => {
    const item = c.id === 'roofc-none' ? STYLE_COLOUR : getItem(c.id)!;
    const req = c.id === 'roofc-none' ? { ok: true } : meetsRequirement(c.id, owned, wallet.studyMin);
    if (!req.ok) {
      if ('plus' in req && req.plus) plusGate('item', c.id, { title: item.name, preview: <MiniHouse spec={thumbSpec(item)} className="h-56 w-56" /> });
      else setMsg({ text: req.reason ?? 'Not yet.', ok: false });
      return;
    }
    const blocked = blockedFor(c);
    if (blocked) return setMsg({ text: blocked, ok: false });
    let r: { ok: boolean; reason?: string } = { ok: true };
    if (c.category === 'roof' || c.category === 'door' || c.category === 'window') {
      r = commitHouse(withChoice(house, c), { label: item.name });
    } else {
      if (c.id !== 'roofc-none' && !owned[c.id] && item.price > 0) r = buy(c.id);
      if (r.ok) {
        if (c.category === 'paint') r = setExterior({ paint: c.id });
        else if (c.category === 'facade') r = setExterior({ facade: c.id });
        else if (c.category === 'roofcolor') r = setExterior({ roofColor: c.id === 'roofc-none' ? null : c.id });
        else r = setExterior({ decor: withChoice(house, c).decor ?? [] });
      }
    }
    if (r.ok) {
      setChoice(null);
      setPulse((n) => n + 1);
      setMsg({ text: c.category === 'exdecor' && !house.decor?.includes(c.id) ? `${item.name} added.` : c.category === 'exdecor' ? `${item.name} removed.` : `${item.name} is on your house.`, ok: true });
    } else setMsg({ text: r.reason ?? 'That didn’t work.', ok: false });
  };

  const current = choice ? (choice.id === 'roofc-none' ? STYLE_COLOUR : getItem(choice.id)) : undefined;
  const currentCost = choice ? costOf(choice) : 0;
  const currentOn = choice ? isEquipped(house, choice) : false;
  const currentReq = choice && choice.id !== 'roofc-none' ? meetsRequirement(choice.id, owned, wallet.studyMin) : { ok: true };
  const currentBlocked = choice ? blockedFor(choice) : null;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <Link to="/app/upgrades" className="mb-1 inline-flex items-center gap-1 text-sm font-bold text-muted hover:text-ink">
            <ArrowLeft size={14} /> Construction office
          </Link>
          <h1 className="sl-world-title text-left text-display leading-none">Exterior Studio</h1>
          <p className="mt-2 w-fit rounded-full bg-card/95 px-3 py-1 text-small font-bold text-muted shadow-[var(--sl-surface-ring)]">Mix any roof, colour, wall and trim. Try things on first, pay only for what you keep.</p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-sm font-extrabold shadow-[var(--sl-surface-ring)]">
          <PriceChip price={wallet.points} size="sm" className="!bg-transparent !p-0 !shadow-none" /> to spend
        </span>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* ── live preview on the player's own house ── */}
        <section aria-label="Live preview" className="lg:sticky lg:top-4 lg:self-start">
          <div className="relative overflow-hidden rounded-sheet bg-[linear-gradient(180deg,#dff0f7_0%,#eef6e4_62%,#e4efd2_100%)] shadow-[var(--sl-surface-ring),var(--sl-float)]">
            <motion.div key={pulse} initial={reduced || pulse === 0 ? false : { scale: 0.96, y: 6 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}>
              <HouseScene house={preview} view="exterior" fit="content" interactive={false} setting="flat" className="h-[22rem] w-full md:h-[30rem]" ariaLabel="Preview of your house" />
            </motion.div>
            <AnimatePresence>
              {pulse > 0 && !reduced && (
                <motion.div key={`burst${pulse}`} className="pointer-events-none absolute inset-0 grid place-items-center" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.1, delay: 0.3 }}>
                  {Array.from({ length: 8 }, (_, i) => (
                    <motion.span
                      key={i}
                      className="absolute text-[var(--sl-honey)]"
                      initial={{ x: 0, y: 0, scale: 0.4 }}
                      animate={{ x: Math.cos((i / 8) * Math.PI * 2) * 150, y: Math.sin((i / 8) * Math.PI * 2) * 110 - 30, scale: 1 }}
                      transition={{ duration: 0.8, ease: 'easeOut' }}
                    >
                      <Sparkles size={18} fill="currentColor" />
                    </motion.span>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
            <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
              <span className="flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-1 text-xs font-extrabold shadow-[var(--sl-surface-ring)]">
                {choice && !held ? <Eye size={13} /> : <Check size={13} />}
                {choice && !held ? 'Previewing' : own ? 'Your house' : 'Sample cottage'}
              </span>
              {!own && <span className="rounded-full bg-card/95 px-2.5 py-1 text-xs font-bold text-muted shadow-[var(--sl-surface-ring)]">Build walls and a roof to see your own</span>}
            </div>
          </div>

          {/* action bar for the option being previewed */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={choice ? `${choice.id}:${choice.color ?? 0}` : 'idle'}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="mt-3 flex min-h-[4.25rem] flex-wrap items-center gap-3 rounded-card bg-card px-4 py-3 shadow-[var(--sl-surface-ring)]"
              role="status"
            >
              {choice && current ? (
                <>
                  <div className={cn('min-w-0 flex-1', needsPreview(choice.id) && 'basis-full')}>
                    <p className="flex items-center gap-2 font-display text-lg font-semibold leading-tight">
                      {current.name}
                      {current.plus && <PlusBadge size={18} locked={!hasPlus && !owned[current.id]} />}
                    </p>
                    <p className="line-clamp-1 text-sm text-muted">{currentBlocked ?? (!currentReq.ok ? currentReq.reason : current.blurb ?? info.hint)}</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setChoice(null)}>
                    Cancel
                  </Button>
                  {needsPreview(choice.id) ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <TrialChip feature="exterior-previews" />
                      <Button
                        size="md"
                        loading={asking}
                        onClick={() => (previews.left > 0 ? void tryOn(choice) : openLimit('exterior-previews', { title: current.name, preview: <MiniHouse spec={thumbSpec(current)} className="h-56 w-56" /> }))}
                      >
                        <Eye size={15} /> {previews.left > 0 ? 'Try it on my house' : 'See with Plus'}
                      </Button>
                    </span>
                  ) : (
                  <Button
                    size="md"
                    disabled={currentOn && choice.category !== 'exdecor' ? true : currentReq.ok && (!!currentBlocked || currentCost > wallet.points)}
                    onClick={() => apply(choice)}
                  >
                    {!currentReq.ok ? (
                      <>
                        <Lock size={15} /> {'plus' in currentReq && currentReq.plus ? 'Unlock with Plus' : 'Locked'}
                      </>
                    ) : currentOn ? (
                      choice.category === 'exdecor' ? 'Remove' : 'Equipped'
                    ) : currentCost > 0 ? (
                      <>
                        <Hammer size={15} /> Buy &amp; equip · {currentCost}
                      </>
                    ) : (
                      'Equip'
                    )}
                  </Button>
                  )}
                </>
              ) : msg ? (
                <p className={cn('flex items-center gap-2 text-sm font-bold', msg.ok ? 'text-accent-ink' : 'text-ink')}>
                  {msg.ok ? <Check size={16} /> : <Lock size={14} />} {msg.text}
                </p>
              ) : (
                <p className="text-sm text-muted">Tap any option to try it on your house. Nothing is bought until you equip it.{!hasPlus && ' Pieces with a star are Plus; you can try some on your own house for free.'}</p>
              )}
            </motion.div>
          </AnimatePresence>
        </section>

        {/* ── catalogue ── */}
        <section aria-label="Exterior options" className="flex min-w-0 flex-col gap-3">
          <div className="sl-noscrollbar flex gap-1 overflow-x-auto rounded-full bg-card p-1 shadow-[var(--sl-surface-ring)]" role="tablist" aria-label="Exterior categories">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => {
                  setTab(t.id);
                  setChoice(null);
                  setMsg(null);
                }}
                className={cn(
                  'relative shrink-0 rounded-full px-3.5 py-1.5 text-sm font-extrabold transition-colors',
                  tab === t.id ? 'text-on-ink' : 'text-muted hover:bg-ink/[0.05] hover:text-ink',
                )}
              >
                {tab === t.id && <motion.span layoutId="ext-tab" className="absolute inset-0 rounded-full bg-inkfill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <span className="relative">{t.label}</span>
              </button>
            ))}
          </div>
          <p className="w-fit rounded-full bg-card/90 px-3 py-1 text-sm font-semibold text-muted shadow-[var(--sl-surface-ring)]">{info.hint}</p>

          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
            {items.map((i, idx) => {
              const c = choiceFor(i);
              const on = isEquipped(house, c);
              const sel = choice?.id === i.id && choice.category === tab;
              const req = i.id === 'roofc-none' ? { ok: true } : meetsRequirement(i.id, owned, wallet.studyMin);
              const plusLocked = i.plus && !hasPlus && !owned[i.id];
              const have = i.id === 'roofc-none' || i.price === 0 || (tab !== 'roof' && tab !== 'door' && tab !== 'window' && !!owned[i.id]);
              const cost = costOf(c);
              const sw = i.colors ?? [];
              return (
                <motion.li key={i.id} initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(idx, 10) * 0.025, duration: 0.25 }}>
                  <div
                    className={cn(
                      'group relative flex h-full flex-col overflow-hidden rounded-card bg-card transition-[box-shadow,transform] duration-200',
                      sel ? 'shadow-[0_0_0_2px_var(--sl-ink),var(--sl-drop-sm)] -translate-y-0.5' : on ? 'shadow-[0_0_0_2px_var(--sl-accent)]' : 'shadow-[var(--sl-surface-ring)] hover:-translate-y-0.5 hover:shadow-[var(--sl-surface-ring),0_8px_18px_-10px_rgba(40,30,20,.35)]',
                    )}
                  >
                    <button type="button" onClick={() => { setChoice(sel ? null : c); setMsg(null); }} aria-pressed={sel} aria-label={`Preview ${i.name}`} className="flex flex-1 flex-col text-left outline-offset-[-3px]">
                      <span className={cn('relative block aspect-[5/4] w-full bg-[linear-gradient(180deg,#f3f8ee,#e9f1e0)]', !req.ok && !('plus' in req && req.plus) && 'opacity-60 grayscale-[.4]')}>
                        <MiniHouse spec={thumbSpec(i)} crop={cropFor(tab, i.id)} title={i.name} className="absolute inset-0 h-full w-full p-1.5 transition-transform duration-300 ease-out group-hover:scale-[1.04]" />
                        {tab === 'roofcolor' && i.id !== 'roofc-none' && <span aria-hidden className="absolute bottom-2 left-2 h-4 w-4 rounded-full shadow-[0_0_0_2px_#fff,0_1px_3px_rgba(0,0,0,.25)]" style={{ background: ROOF_COLORS[i.id] }} />}
                        {i.plus && <PlusBadge className="absolute left-2 top-2" size={18} locked={plusLocked} />}
                        <AnimatePresence>
                          {on && (
                            <motion.span
                              initial={reduced ? false : { scale: 0, rotate: -30 }}
                              animate={{ scale: 1, rotate: 0 }}
                              exit={{ scale: 0 }}
                              transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                              className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-extrabold text-white shadow-[0_2px_0_var(--sl-accent-edge)]"
                            >
                              <Check size={11} strokeWidth={3.5} /> {tab === 'exdecor' ? 'On' : 'Equipped'}
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </span>
                      <span className="flex items-start justify-between gap-2 px-2.5 pb-2 pt-2">
                        <span className="min-w-0">
                          <span className="line-clamp-1 text-sm font-extrabold leading-tight">{i.name}</span>
                          <span className="mt-0.5 block text-[11px] font-bold text-muted">
                            {tab === 'roof' ? `${roofPitchLabel(i.id)} · ${i.price}/tile` : tab === 'door' || tab === 'window' ? `${i.price} each` : i.category === 'roofcolor' && i.id === 'roofc-none' ? 'Each style’s own' : have ? 'Owned' : ' '}
                          </span>
                        </span>
                        {!req.ok && !('plus' in req && req.plus) ? (
                          <span className="flex shrink-0 items-center gap-1 text-[11px] font-bold text-muted" title={req.reason}>
                            <Lock size={11} /> {req.reason?.replace('Unlocks at ', '').replace(/\.$/, '')}
                          </span>
                        ) : !on && cost > 0 ? (
                          <PriceChip price={cost} size="sm" className="shrink-0" />
                        ) : null}
                      </span>
                    </button>
                    {sw.length > 1 && (
                      <span className="flex gap-1 px-2.5 pb-2.5" role="group" aria-label={`${i.name} colours`}>
                        {sw.map((col, n) => (
                          <button
                            key={col}
                            type="button"
                            aria-label={`Colour ${n + 1}`}
                            aria-pressed={(swatch[i.id] ?? 0) === n}
                            onClick={() => {
                              setSwatch((m) => ({ ...m, [i.id]: n }));
                              setChoice({ category: tab, id: i.id, color: n });
                            }}
                            className={cn('h-5 w-5 rounded-full transition-transform hover:scale-110', (swatch[i.id] ?? 0) === n ? 'shadow-[0_0_0_2px_var(--sl-card),0_0_0_3.5px_var(--sl-ink)]' : 'shadow-[inset_0_0_0_1px_rgba(0,0,0,.15)]')}
                            style={{ background: variantColor(i.id, n) }}
                          />
                        ))}
                      </span>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </ul>
          <p className="w-fit rounded-2xl bg-card/90 px-3 py-1.5 text-xs font-semibold text-muted shadow-[var(--sl-surface-ring)]">Roof styles, doors and windows are priced per piece and use pieces you already own first. Colours, wall materials and decorations are one-time unlocks.</p>
        </section>
      </div>
    </div>
  );
}

function cropFor(tab: Tab, id: string): 'full' | 'roof' | 'wall' {
  if (tab === 'roof' || tab === 'roofcolor') return 'roof';
  if (tab === 'exdecor') return ['decor-chimney', 'decor-weathervane', 'plus-decor-trim'].includes(id) ? 'roof' : 'wall';
  return tab === 'paint' ? 'full' : 'wall';
}

function roofPitchLabel(m: string) {
  const p = roofStyle(m).pitch;
  return p >= 1.3 ? 'Steep' : p <= 0.88 ? 'Low' : 'Classic';
}
