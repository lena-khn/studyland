/**
 * Moving previews of what Plus adds, drawn with the app's own art (never mock-ups): the same pieces the
 * person gets. Used by the paywall for the feature they picked and by the pricing page.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HouseScene } from '@/engine/HouseScene';
import { CritterArt, type CritterKind } from '@/assets/critters';
import { MiniHouse, DEFAULT_MINI } from '@/assets/miniHouse';
import { PlaceVignette } from '@/features/studyroom/PlaceVignette';
import { freeHouse, plusHouse } from '@/features/house/demo';
import { SkyScene } from '@/features/sky/SkyPicker';
import { SKIES } from '@/features/sky/sky';
import { useReducedMotion, SPRING } from '@/lib/motion';
import { COATS } from './coats';
import type { FeatureId } from '@/game/access';
import { cn } from '@/lib/utils';

/** Steps through `n` frames; holds still with reduced motion. */
function useFrames(n: number, ms: number) {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const t = window.setInterval(() => setI((x) => (x + 1) % n), ms);
    return () => window.clearInterval(t);
  }, [n, ms, reduced]);
  return i;
}

function Fade({ k, children }: { k: string | number; children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      <motion.div key={k} className="absolute inset-0" initial={{ opacity: 0, scale: reduced ? 1 : 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.8 }}>
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

const MEADOW = 'bg-[linear-gradient(180deg,#dff0f7_0%,#eef6e4_62%,#dcebc8_100%)]';

/** The free cottage growing into the Plus one, and back. */
function Growing() {
  const i = useFrames(2, 3600);
  const houses = useMemo(() => [freeHouse(), plusHouse()], []);
  return (
    <div className={cn('absolute inset-0', MEADOW)}>
      <Fade k={i}>
        <HouseScene house={houses[i]} view="exterior" fit="content" interactive={false} setting="flat" className="h-full w-full" ariaLabel={i ? 'A three-storey house with a garden, built with Plus' : 'A one-storey cottage from the free collection'} />
      </Fade>
      <span className="sl-sticker absolute bottom-3 left-3 px-2.5 py-0.5 text-[11px]">{i ? 'with Plus' : 'Free'}</span>
    </div>
  );
}

const ROOFS = ['plus-roof-victorian', 'plus-roof-kawara', 'roof-moss', 'roof-ceramic'];
function Exteriors() {
  const i = useFrames(ROOFS.length, 2200);
  return (
    <div className={cn('absolute inset-0 grid place-items-center', MEADOW)}>
      <Fade k={i}>
        <MiniHouse spec={{ ...DEFAULT_MINI, roof: ROOFS[i], exterior: { paint: i % 2 ? 'paint-sky' : 'plus-paint-dusk', facade: i % 2 ? 'facade-brick' : 'facade-timber', decor: ['plus-decor-trim'] }, door: { id: 'door-arch', color: i } }} crop="full" className="h-full w-full p-6" />
      </Fade>
    </div>
  );
}

function Skies({ season }: { season: boolean }) {
  const list = SKIES.filter((s) => (s.kind === 'season') === season);
  const i = useFrames(list.length, 3400);
  return (
    <Fade k={i}>
      <SkyScene sky={list[i]} className="h-full w-full" />
      <span className="sl-sticker absolute bottom-3 left-3 px-2.5 py-0.5 text-[11px]">{list[i].name}</span>
    </Fade>
  );
}

const PLACES = ['tokyo-rain', 'winter-lodge', 'sakura-garden', 'midnight-library', 'night-train'];
function Places() {
  const i = useFrames(PLACES.length, 3800);
  return (
    <Fade k={i}>
      <PlaceVignette place={PLACES[i]} />
    </Fade>
  );
}

const FRIENDS: CritterKind[] = ['fox', 'capybara', 'frog', 'llama', 'hamster', 'cloud'];
function Friends() {
  const i = useFrames(FRIENDS.length, 1700);
  const reduced = useReducedMotion();
  return (
    <div className="absolute inset-0 flex items-end justify-center overflow-hidden bg-[linear-gradient(180deg,#e4f1f0,#dcebc8)] pb-[8%]">
      {[0, 1, 2].map((n) => {
        const k = FRIENDS[(i + n) % FRIENDS.length];
        return (
          <motion.div key={k} layout={!reduced} initial={reduced ? false : { opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0, scale: n === 1 ? 1.15 : 0.85 }} transition={SPRING.bouncy} className="w-[30%]">
            <CritterArt kind={k} mood={n === 1 ? 'cheer' : 'happy'} size={170} className="h-auto w-full" color={n === 2 ? COATS[i % COATS.length].color : undefined} />
          </motion.div>
        );
      })}
    </div>
  );
}

const BUSY = ['garden', 'cook', 'paint', 'build'] as const;
function Activities() {
  const i = useFrames(BUSY.length, 2400);
  return (
    <div className="absolute inset-0 overflow-hidden bg-[linear-gradient(180deg,#f9e9c9,#dcebc8)]">
      <Fade k={i}>
        <span className="grid h-full w-full place-items-center">
          <CritterArt kind="panda" mood={BUSY[i]} size={260} className="h-[82%] w-auto" />
        </span>
      </Fade>
    </div>
  );
}

function Outing() {
  return (
    <div className="absolute inset-0">
      <Places />
      <div className="absolute bottom-[3%] left-1/2 flex w-[52%] -translate-x-1/2 justify-center">
        <CritterArt kind="bunny" mood="play" size={170} className="h-auto w-3/4" />
      </div>
    </div>
  );
}

/** Moving bars: sounds, or a growing history. */
function Bars({ n, sway }: { n: number; sway: boolean }) {
  const reduced = useReducedMotion();
  return (
    <div className="absolute inset-0 flex items-end justify-center gap-[2.2%] bg-[linear-gradient(180deg,#e7f0f3,#dcebc8)] px-[10%] pb-[12%] pt-[16%]" aria-hidden>
      {Array.from({ length: n }, (_, i) => {
        const h = 24 + ((i * 37) % 60) + (sway ? 0 : i * 1.2);
        return (
          <motion.span
            key={i}
            className="flex-1 rounded-t-[10px] shadow-[0_0_0_1.6px_var(--sl-ink)]"
            style={{ background: i % 4 === 1 ? 'var(--sl-honey)' : '#8fb98b', originY: 1 }}
            initial={reduced ? { height: `${h}%` } : { height: '6%' }}
            animate={reduced ? { height: `${h}%` } : sway ? { height: [`${h * 0.5}%`, `${h}%`, `${h * 0.65}%`] } : { height: `${h}%` }}
            transition={reduced ? { duration: 0 } : sway ? { duration: 1.4 + (i % 4) * 0.3, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' } : { duration: 0.9, delay: i * 0.05 }}
          />
        );
      })}
    </div>
  );
}

const ART: Partial<Record<FeatureId, () => ReactNode>> = {
  'house-rooms': () => <Growing />,
  'land-blocks': () => <Growing />,
  'design-presets': () => <Growing />,
  'build-tools': () => <Growing />,
  storeys: () => <Growing />,
  collections: () => <Growing />,
  'exterior-previews': () => <Exteriors />,
  'custom-weather': () => <Skies season={false} />,
  seasons: () => <Skies season />,
  'study-places': () => <Places />,
  'host-sessions': () => <Places />,
  'study-clubs': () => <Places />,
  companions: () => <Friends />,
  'active-companions': () => <Friends />,
  'shared-homes': () => <Growing />,
  'house-styles': () => <Exteriors />,
  'sound-mixes': () => <Bars n={14} sway />,
  'timer-presets': () => <Activities />,
  'exam-countdowns': () => <Bars n={12} sway={false} />,
  'revision-planner': () => <Bars n={12} sway={false} />,
  'companion-outings': () => <Outing />,
  'focus-activities': () => <Activities />,
  'ambient-sounds': () => <Bars n={14} sway />,
  'progress-history': () => <Bars n={18} sway={false} />,
  'focus-report': () => <Bars n={12} sway={false} />,
};

export const hasPreview = (id: FeatureId) => !!ART[id];
export function FeaturePreview({ feature, className }: { feature: FeatureId; className?: string }) {
  return <div className={cn('relative overflow-hidden', className)}>{ART[feature]?.()}</div>;
}

/** What the paywall says about each limit: what happened, what stays free, what Plus opens. */
export const LIMIT_COPY: Partial<Record<FeatureId, { title: string; used: string; free: string; plus: [string, string, string] }>> = {
  'focus-activities': { title: 'Every focus activity', used: 'You’ve used your free sessions with Plus activities.', free: 'Studying, reading and baking stay free, with no limit on focus sessions.', plus: ['Gardening, cooking, painting, building, knitting and fishing', 'Swap between them whenever you like', 'Plus every sound and mix to go with them'] },
  'study-places': { title: 'Nine more places to study', used: 'You’ve used your free sessions in Plus places.', free: 'Twelve places stay free, and you can always join a friend in theirs.', plus: ['Rainy Tokyo, a winter lodge, a night train and six more', 'Host there as often as you like', 'Friends you invite never need Plus'] },
  'host-sessions': { title: 'Host as often as you like', used: 'You’ve hosted your free sessions for this week.', free: 'Joining friends’ rooms is always free, and your hosting refills on Monday.', plus: ['Unlimited hosted sessions', 'Rooms for up to 12 people', 'Nine more places to meet in'] },
  'house-rooms': { title: 'A house with more rooms', used: 'This would be one room more than a free home has.', free: 'Everything you’ve built stays, and you can rearrange it freely.', plus: ['As many rooms as you like', 'A second and third storey', 'Every furniture collection to fill them'] },
  'land-blocks': { title: 'More land to grow into', used: 'You’ve added all the land that comes with Free.', free: 'Your land is yours for good, whatever you build on it.', plus: ['Grow up to a 24×24 estate, bought with Study Points', 'Koi ponds, arbours and a whole garden collection', 'Seasons and weather over all of it'] },
  'design-presets': { title: 'Keep every version of your home', used: 'Free keeps one saved design.', free: 'The design you saved stays, and you can replace it any time.', plus: ['Save up to 20 designs', 'Swap between them in one tap', 'Restyle whole floors at once'] },
  'build-tools': { title: 'Restyle & duplicate', used: 'You’ve used your free goes with the faster building tools.', free: 'You can still place and change every piece by hand.', plus: ['Repaper or refloor a whole storey in one go', 'Duplicate furniture, colours and all', 'Save up to 20 house designs'] },
  'exterior-previews': { title: 'Every roof, wall and trim', used: 'You’ve tried your free Plus exteriors.', free: 'The ones you’ve tried stay open to look at, and the starter exteriors are free to use.', plus: ['Eleven roof styles and seven wall materials', 'Every paint and roof colour', 'Ivy, shutters, gingerbread trim and more'] },
  'custom-weather': { title: 'Your own weather', used: 'You’ve used your free skies.', free: 'Day and night still follow the clock over your land.', plus: ['Rain, snow, mist and shooting stars, any time', 'All four seasons whenever you want them', 'Nothing to wait for, nothing to unlock'] },
  seasons: { title: 'Any season, any day', used: 'You’ve had your free visit to this season.', free: 'Seasons you haven’t opened yet each still have a free visit.', plus: ['Spring blossom to winter frost, whenever you like', 'Rain, snow, mist and shooting stars too', 'Looks lovely with the Wisteria garden'] },
  companions: { title: 'A home full of friends', used: 'Free comes with one companion, yours for good.', free: 'Your companion isn’t going anywhere, with or without Plus.', plus: ['Adopt all 14 with Study Points', 'Six coats for any of them', 'Unlimited outings together'] },
  'shared-homes': { title: 'A home to share', used: 'Opening a shared home is part of Plus.', free: 'Friends you invite live there for free, and you can move into a friend’s home any time.', plus: ['One house for up to four friends', 'A bedroom each, a living room and a garden', 'Shared weekly goals and a house diary'] },
  'active-companions': { title: 'Bring the others along', used: 'Free has one companion out at a time.', free: 'Everyone you’ve adopted stays yours, and you can swap who’s out.', plus: ['Up to three out on your land together', 'They play, nap and keep each other company', 'All 14 to adopt with Study Points'] },
  'house-styles': { title: 'A whole new look in one tap', used: 'You’ve tried your free house styles.', free: 'Two styles are free to use, and the ones you tried stay open to look at.', plus: ['Every house style on your own home', 'Every piece in them, inside and out', 'Save up to 20 designs and swap back any time'] },
  'sound-mixes': { title: 'Save every mix', used: 'You’ve saved your free mixes.', free: 'They stay, and rain, café and brown noise are always free.', plus: ['Save as many mixes as you like', 'All 17 ambient sounds', 'Eleven ready-made mixes'] },
  'timer-presets': { title: 'A timer for every subject', used: 'Free keeps two saved timers.', free: 'Any length still works, and you can swap the ones you’ve saved.', plus: ['Save as many timers as you like', 'All nine focus activities', 'Every ambient sound'] },
  'exam-countdowns': { title: 'Every exam, counted down', used: 'Free counts down to one exam at a time.', free: 'You can add every exam to your planner; one of them gets the countdown.', plus: ['A countdown for every exam', 'The revision planner, as often as you like', 'Reports for each subject'] },
  'revision-planner': { title: 'A plan for every exam', used: 'You’ve made your free revision plans.', free: 'The plans you made stay in your planner, and you can add sessions by hand.', plus: ['Plan and re-plan whenever things change', 'A countdown for every exam', 'Your full study history'] },
  'companion-outings': { title: 'More days out together', used: 'You’ve been on your free outings.', free: 'Your companion still studies beside you every session.', plus: ['Picnics, stargazing, snow days and the sea', 'Take any companion, in any coat', 'All 14 companions to adopt'] },
  'ambient-sounds': { title: 'Every sound and mix', used: 'This one is part of Plus.', free: 'Rain, café and brown noise are free, for as long as you like.', plus: ['All 17 sounds, mixed how you like', 'Eleven ready-made mixes', 'Save your own'] },
  'progress-history': { title: 'Your whole history', used: 'Free charts show the last 7 days.', free: 'All-time totals and your data export stay free. Nothing is ever deleted.', plus: ['30 and 90 day charts and the weekly trend', 'Your study calendar', 'A focus report that’s always up to date'] },
  'focus-report': { title: 'A report that keeps up', used: 'You’ve made your free report. It’s still there to read.', free: 'Your totals and the last 7 days are always up to date.', plus: ['Best hours, week rhythm and subject trends, live', 'A full year as a garden', 'Every chart on the Progress page'] },
  'study-clubs': { title: 'More clubhouses', used: 'Free accounts can host one club.', free: 'You can join as many friends’ clubs as before.', plus: ['Host up to three clubs', 'Unlimited hosted study sessions', 'Nine more places to meet'] },
};
