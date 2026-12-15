/**
 * "Look around Plus" on the pricing page: the real things, to touch. Drag a cottage from Free to Plus,
 * change the sky, dress a companion, recolour a sofa, try on a wardrobe. Nothing here needs an account.
 */
import { useId, useMemo, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { HouseScene } from '@/engine/HouseScene';
import { CritterArt, type CritterKind } from '@/assets/critters';
import { ItemThumb } from '@/assets/registry';
import { Avatar, COMPANIONS, DEFAULT_AVATAR, type AvatarConfig } from '@/assets/characters';
import { getItem } from '@/engine/catalog';
import { freeHouse, plusHouse } from '@/features/house/demo';
import { CharacterStage } from '@/features/avatar/AvatarEditor';
import { PlaceVignette } from '@/features/studyroom/PlaceVignette';
import { PLUS_PLACES } from '@/features/studyroom/themes';
import { SkyLayer } from '@/features/sky/SkyLayer';
import { SKIES } from '@/features/sky/sky';
import { COATS } from './coats';
import { SPRING, useReducedMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';

const MEADOW = 'bg-[linear-gradient(180deg,#dff0f7_0%,#eef6e4_62%,#dcebc8_100%)]';

/** One cottage, two plans. The handle is a real slider: drag it, or use the arrow keys. */
export function HouseCompare({ className }: { className?: string }) {
  const [at, setAt] = useState(52);
  const id = useId();
  const [free, plus] = useMemo(() => [freeHouse(), plusHouse()], []);
  const house = (h: typeof free, label: string) => <HouseScene house={h} view="exterior" fit="land" interactive={false} setting="flat" className="h-full w-full" ariaLabel={label} />;
  return (
    <div className={cn('relative select-none overflow-hidden', MEADOW, className)}>
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}>{house(free, 'A one-storey cottage built from the free starter collection')}</div>
      <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${at}%)` }}>{house(plus, 'The same cottage with Plus: three storeys, a Victorian roof, a koi pond and blossom')}</div>
      <span className="sl-sticker absolute left-3 top-3 px-3 py-1 text-[12px]" style={{ opacity: at > 16 ? 1 : 0 }}>Free</span>
      <span className="sl-sticker absolute right-3 top-3 px-3 py-1 text-[12px]" style={{ opacity: at < 86 ? 1 : 0 }}>Plus</span>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 w-[2.5px] -translate-x-1/2 bg-[var(--sl-ink)]" style={{ left: `${at}%` }}>
        <span className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-card shadow-[0_0_0_2.5px_var(--sl-ink),2px_3px_0_var(--sl-ink)]">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="var(--sl-ink)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m9 7-5 5 5 5M15 7l5 5-5 5" /></svg>
        </span>
      </div>
      <label htmlFor={id} className="sr-only">Compare a free cottage with a Plus one</label>
      <input id={id} type="range" min={4} max={96} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-valuetext={`${at}% free cottage, ${100 - at}% Plus`} className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
    </div>
  );
}

function Chips<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<{ id: T; name: string }>; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)} className={cn('rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold transition', value === o.id ? 'bg-[var(--sl-honey)] text-[#1d2a24] shadow-[0_0_0_2px_var(--sl-outline)]' : 'bg-card shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--sl-outline)_35%,transparent)] hover:shadow-[0_0_0_1.5px_var(--sl-outline)]')}>
          {o.name}
        </button>
      ))}
    </div>
  );
}

function SkyTab() {
  const [id, setId] = useState(SKIES[4].id);
  const reduced = useReducedMotion();
  const sky = SKIES.find((s) => s.id === id)!;
  const house = useMemo(() => plusHouse(), []);
  return (
    <Stage
      art={
        <>
          <div className={cn('absolute inset-0 transition-[filter] duration-1000', MEADOW)} style={{ filter: sky.grade }}>
            <HouseScene house={house} view="exterior" fit="land" interactive={false} setting="flat" className="h-full w-full" ariaLabel={`A cottage in ${sky.name.toLowerCase()}`} />
          </div>
          <span className="absolute inset-0 [--sky-h:34rem]"><SkyLayer sky={sky} still={reduced} /></span>
        </>
      }
      title="Pick the sky"
      body="Four kinds of weather and all four seasons, over your own land."
    >
      <Chips label="Sky" value={id} options={SKIES} onChange={setId} />
    </Stage>
  );
}

function PlacesTab() {
  const [id, setId] = useState(PLUS_PLACES[0].id);
  return (
    <Stage art={<PlaceVignette place={id} />} title="Meet somewhere new" body="Nine places to study together. Friends you invite come in free.">
      <Chips label="Place" value={id} options={PLUS_PLACES} onChange={setId} />
    </Stage>
  );
}

function FriendsTab() {
  const [kind, setKind] = useState<CritterKind>('fox');
  const [coat, setCoat] = useState<string>('none');
  const reduced = useReducedMotion();
  const info = COMPANIONS.find((c) => c.kind === kind);
  return (
    <Stage
      art={
        <div className="absolute inset-0 grid place-items-center bg-[linear-gradient(180deg,#e4f1f0,#dcebc8)]">
          <motion.div key={`${kind}${coat}`} initial={reduced ? false : { scale: 0.86, y: 18 }} animate={{ scale: 1, y: 0 }} transition={SPRING.bouncy} className="grid h-[82%] place-items-center">
            <CritterArt kind={kind} mood="happy" color={COATS.find((c) => c.id === coat)?.color} size={320} className="h-full w-auto" />
          </motion.div>
        </div>
      }
      title={info?.name ?? ''}
      body={info?.blurb ?? ''}
    >
      <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Companion">
        {COMPANIONS.map((c) => (
          <button key={c.kind} type="button" aria-pressed={kind === c.kind} aria-label={c.name} title={c.name} onClick={() => setKind(c.kind)} className={cn('grid aspect-square place-items-center rounded-[0.8rem] p-0.5 transition', kind === c.kind ? 'bg-[var(--sl-honey)] shadow-[0_0_0_2px_var(--sl-outline)]' : 'bg-card shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--sl-outline)_30%,transparent)] hover:-translate-y-0.5')}>
            <CritterArt kind={c.kind} mood="idle" size={44} className="h-auto w-full" />
          </button>
        ))}
      </div>
      <Chips label="Coat" value={coat} options={[{ id: 'none', name: 'Natural' }, ...COATS]} onChange={setCoat} />
    </Stage>
  );
}

const PIECES = ['plus-velvet-sofa', 'plus-writing-desk', 'plus-arched-bookcase', 'plus-globe', 'piano', 'fireplace', 'plus-koi-pond', 'tree-sakura'];
function FurnitureTab() {
  const [id, setId] = useState(PIECES[0]);
  const [color, setColor] = useState(0);
  const reduced = useReducedMotion();
  const item = getItem(id)!;
  return (
    <Stage
      art={
        <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(60%_60%_at_50%_62%,#fffaf0,#efe6d3)]">
          <motion.div key={id} initial={reduced ? false : { scale: 0.88, y: 14 }} animate={{ scale: 1, y: 0 }} transition={SPRING.bouncy}>
            <ItemThumb itemId={id} color={color} size={300} className="h-auto w-[min(70vw,19rem)]" />
          </motion.div>
        </div>
      }
      title={item.name}
      body={item.blurb ?? 'Bought with Study Points, like everything else. Plus never sells points.'}
    >
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Furniture">
        {PIECES.map((p) => (
          <button key={p} type="button" aria-pressed={id === p} aria-label={getItem(p)?.name} onClick={() => (setId(p), setColor(0))} className={cn('grid aspect-square place-items-center rounded-tile p-1 transition', id === p ? 'bg-[var(--sl-honey)] shadow-[0_0_0_2px_var(--sl-outline)]' : 'bg-card shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--sl-outline)_30%,transparent)] hover:-translate-y-0.5')}>
            <ItemThumb itemId={p} size={64} className="h-auto w-full" />
          </button>
        ))}
      </div>
      {(item.colors?.length ?? 0) > 1 && (
        <div className="flex gap-2" role="group" aria-label="Colour">
          {item.colors!.map((c, i) => (
            <button key={c} type="button" aria-label={`Colour ${i + 1}`} aria-pressed={color === i} onClick={() => setColor(i)} className={cn('h-8 w-8 rounded-full transition hover:scale-110', color === i ? 'shadow-[0_0_0_2px_var(--sl-card),0_0_0_4px_var(--sl-outline)]' : 'shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--sl-outline)_35%,transparent)]')} style={{ background: c }} />
          ))}
        </div>
      )}
    </Stage>
  );
}

const LOOKS: Array<{ id: string; name: string; cfg: Partial<AvatarConfig> }> = [
  { id: 'reader', name: 'Rainy-day reader', cfg: { outfit: 'cardigan', hat: 'beret', bag: 'satchel', hair: 'bob' } },
  { id: 'gardener', name: 'Head gardener', cfg: { outfit: 'overalls', hat: 'sunhat', bag: 'tote', hair: 'pony', expression: 'joy' } },
  { id: 'sunday', name: 'Slow Sunday', cfg: { outfit: 'pajamas', hair: 'buns', glasses: 'heart', expression: 'shy' } },
  { id: 'market', name: 'Market day', cfg: { outfit: 'dress', hat: 'bucket', bag: 'tote', hair: 'long', expression: 'wink' } },
];
function WardrobeTab() {
  const [id, setId] = useState(LOOKS[0].id);
  const look = LOOKS.find((l) => l.id === id)!;
  return (
    <Stage
      art={
        <CharacterStage viewBox="-60 -70 120 80" className="!absolute inset-0 !rounded-none" label={`An avatar dressed as ${look.name}`}>
          <Avatar cfg={{ ...DEFAULT_AVATAR, accessory: 'none', hat: 'none', glasses: 'none', bag: 'none', ...look.cfg }} pose="wave" />
        </CharacterStage>
      }
      title={look.name}
      body="More hair, outfits, hats, bags and expressions. You can try any of them on for free."
    >
      <Chips label="Look" value={id} options={LOOKS} onChange={setId} />
    </Stage>
  );
}

function Stage({ art, title, body, children }: { art: ReactNode; title: string; body: string; children: ReactNode }) {
  return (
    <div className="grid md:grid-cols-[1.35fr_1fr]">
      <div className="relative min-h-[18rem] overflow-hidden border-b-[length:var(--sl-line)] border-[var(--sl-outline)] md:min-h-[27rem] md:border-b-0 md:border-r-[length:var(--sl-line)]">{art}</div>
      <div className="flex flex-col justify-center gap-4 p-5 md:p-7">
        <div aria-live="polite">
          <h3 className="font-display text-[1.6rem] font-bold leading-tight">{title}</h3>
          <p className="mt-1 text-[15px] text-muted">{body}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

const TABS = [
  { id: 'sky', name: 'Skies', el: <SkyTab /> },
  { id: 'friends', name: 'Companions', el: <FriendsTab /> },
  { id: 'furniture', name: 'Furniture', el: <FurnitureTab /> },
  { id: 'places', name: 'Places', el: <PlacesTab /> },
  { id: 'wardrobe', name: 'Wardrobe', el: <WardrobeTab /> },
] as const;

export function ExplorePlus() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('sky');
  return (
    <div className="sl-surface overflow-hidden !rounded-sheet">
      <div role="tablist" aria-label="Look around Plus" className="sl-noscrollbar flex gap-1 overflow-x-auto border-b-[length:var(--sl-line)] border-[var(--sl-outline)] p-2">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" id={`ex-${t.id}`} aria-controls="ex-panel" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn('shrink-0 rounded-full px-4 py-2 font-display text-[1rem] font-bold transition-colors', tab === t.id ? 'bg-inkfill text-on-ink' : 'text-muted hover:text-ink')}>
            {t.name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="ex-panel" aria-labelledby={`ex-${tab}`}>{TABS.find((t) => t.id === tab)!.el}</div>
    </div>
  );
}
