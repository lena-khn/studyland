import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Clock3, CloudRain, CloudSnow, Eye, Home, Layers, Maximize2, Minimize2, Minus, Moon, MoreHorizontal, Plus, Share2, Sun, Sunrise, Sunset } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { HouseScene, type SceneHandle, type ViewMode, type WallMode } from '@/engine/HouseScene';
import type { HouseLayout } from '@/engine/types';
import { parseTileKey } from '@/engine/layout';
import type { AvatarConfig, CompanionKind, Mood, Pose } from '@/assets/characters';
import { timeOfDay, usePrefersReducedMotion } from '@/lib/hooks';
import { useSettings } from '@/stores/settings';
import { useGame } from '@/stores/game';
import { cn } from '@/lib/utils';
import type { LandTheme } from '@/components/GardenBackdrop';
import { WorldScene, zoneIndex, type ZoneId } from '@/world/WorldScene';
import { SKY_FOR, useDayPhase } from '@/world/daynight';

export type Weather = 'clear' | 'rain' | 'snow';

/** The StudyLand world behind every house scene (time of day, sun/moon, clouds, hills, weather). */
const THEME_ZONE: Record<LandTheme, ZoneId> = { meadow: 'meadow', blossom: 'garden', forest: 'forest', riverside: 'riverside', countryside: 'orchard' };
export function Sky({ weather, children, className, zone }: { tod?: 'day' | 'sunset' | 'night'; weather: Weather; children?: ReactNode; className?: string; zone?: ZoneId }) {
  const dayPhase = useDayPhase('local');
  const theme = useGame((s) => (s.profile.landTheme ?? 'meadow') as LandTheme);
  const reducedSetting = useSettings((s) => s.reducedMotion);
  const reduced = usePrefersReducedMotion(reducedSetting);
  return (
    <WorldScene zone={zoneIndex(zone ?? THEME_ZONE[theme] ?? 'meadow')} phase={SKY_FOR[dayPhase]} land={0.56} reduced={reduced} creatures={weather === 'clear'} className={className}>
      {children}
      {weather !== 'clear' && <WeatherLayer kind={weather} />}
    </WorldScene>
  );
}

function WeatherLayer({ kind }: { kind: 'rain' | 'snow' }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: kind === 'rain' ? 70 : 45 }).map((_, i) => (
        <span
          key={i}
          className="absolute"
          style={{
            left: `${(i * 53) % 100}%`,
            top: `${(i * 31) % 100}%`,
            width: kind === 'rain' ? 1.5 : 5,
            height: kind === 'rain' ? 14 : 5,
            borderRadius: 9,
            background: kind === 'rain' ? 'rgba(110,160,210,0.55)' : 'rgba(255,255,255,0.95)',
            animationName: 'sl-rain',
            animationDuration: `${kind === 'rain' ? 0.7 + (i % 5) * 0.1 : 3 + (i % 4)}s`,
            animationTimingFunction: 'linear',
            animationIterationCount: 'infinite',
            animationDelay: `${-(i % 10) * 0.3}s`,
          }}
        />
      ))}
    </div>
  );
}

export interface StageProps {
  house: HouseLayout;
  avatar?: { cfg: AvatarConfig; pose: Pose } | null;
  companion?: { kind: CompanionKind; mood: Mood; accessory?: string; coat?: string } | null;
  onShare?: (svg: SVGSVGElement) => void;
  extraControls?: ReactNode;
  /** Floating content anchored to the top-left (e.g. greeting bubble). */
  topLeft?: ReactNode;
  className?: string;
  initialView?: ViewMode;
  freshLand?: string[];
  /** 'land' keeps the whole property centred and re-frames as land grows. */
  fit?: 'land' | 'content';
  /** No frame: the stage melts into the page (My Land). */
  bare?: boolean;
  /** Keep the land clear of floating UI (fractions of the stage height). */
  frameInset?: { top?: number; bottom?: number };
}

const chip = 'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-extrabold transition-colors duration-150';
const ctl = 'sl-ctl';

export function HouseStage({ house, avatar, companion, onShare, extraControls, topLeft, className, initialView = 'interior', freshLand, fit, bare, frameInset }: StageProps) {
  const scene = useRef<SceneHandle>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<ViewMode>(initialView);
  const [wallMode, setWallMode] = useState<WallMode>('cutaway');
  const [weather, setWeather] = useState<Weather>('clear');
  const [full, setFull] = useState(false);
  const [more, setMore] = useState(false);
  const reduced = usePrefersReducedMotion(useSettings((s) => s.reducedMotion));
  const maxLevel = useMemo(() => Object.keys(house.floors).reduce((m, k) => Math.max(m, parseTileKey(k).L), 0), [house.floors]);
  const [level, setLevel] = useState(2);
  const tod = timeOfDay();
  const dayPhase = useDayPhase('local');

  const toggleFull = async () => {
    if (!document.fullscreenElement) {
      await wrap.current?.requestFullscreen?.().catch(() => undefined);
      setFull(true);
    } else {
      await document.exitFullscreen().catch(() => undefined);
      setFull(false);
    }
  };

  return (
    <div ref={wrap} className={cn('relative overflow-clip', bare ? 'rounded-sheet' : 'rounded-sheet shadow-lift ring-4 ring-white/90', className, full && 'rounded-none ring-0')}>
      <Sky tod={tod} weather={weather} className="h-full w-full">
        <HouseScene
          ref={scene}
          house={house}
          view={view}
          level={Math.min(level, Math.max(maxLevel, 0))}
          wallMode={wallMode}
          avatar={avatar}
          companion={companion}
          reducedMotion={reduced}
          freshLand={freshLand}
          fit={fit}
          frameInset={frameInset}
          className={cn('h-full w-full', dayPhase === 'night' && 'sl-night-grade')}
        />
      </Sky>
      {/* floating controls */}
      <div className="absolute left-3 top-3 flex max-w-[70%] flex-col items-start gap-2">
        {topLeft}
        <div className="flex flex-wrap items-center gap-2">
          <div className="sl-hud flex rounded-full p-1" role="group" aria-label="House view">
            <button onClick={() => setView('interior')} className={cn(chip, view === 'interior' ? 'bg-mint' : 'text-muted hover:text-ink')} aria-pressed={view === 'interior'}>
              <Eye size={16} /> Inside
            </button>
            <button onClick={() => setView('exterior')} className={cn(chip, view === 'exterior' ? 'bg-mint' : 'text-muted hover:text-ink')} aria-pressed={view === 'exterior'}>
              <Home size={16} /> Outside
            </button>
          </div>
          {view === 'interior' && maxLevel > 0 && (
            <div className="sl-hud flex items-center gap-1 rounded-full p-1" role="group" aria-label="Visible floors">
              <Layers size={16} className="ml-2 text-muted" />
              {Array.from({ length: maxLevel + 1 }).map((_, l) => (
                <button key={l} onClick={() => setLevel(l)} className={cn('h-8 w-8 rounded-full text-sm font-extrabold', Math.min(level, maxLevel) === l ? 'bg-lav' : 'text-muted')} aria-pressed={Math.min(level, maxLevel) === l}>
                  {l + 1}
                </button>
              ))}
            </div>
          )}
          {view === 'interior' && Object.keys(house.walls).length > 0 && (
            <button className={cn(chip, 'sl-hud')} onClick={() => setWallMode((m) => (m === 'cutaway' ? 'up' : m === 'up' ? 'down' : 'cutaway'))}>
              Walls: {wallMode === 'cutaway' ? 'peek inside' : wallMode === 'up' ? 'up' : 'down'}
            </button>
          )}
        </div>
      </div>
      <div className="absolute right-3 top-3 flex flex-col items-center gap-2">
        <div className="sl-hud flex flex-col overflow-hidden rounded-full" role="group" aria-label="Zoom">
          <button className="grid h-10 w-10 place-items-center transition-colors hover:bg-accent-wash active:bg-mint dark:hover:bg-ink/10" onClick={() => scene.current?.zoomBy(1.2)} aria-label="Zoom in">
            <Plus size={18} />
          </button>
          <span className="mx-auto h-px w-5 bg-line" aria-hidden />
          <button className="grid h-10 w-10 place-items-center transition-colors hover:bg-accent-wash active:bg-mint dark:hover:bg-ink/10" onClick={() => scene.current?.zoomBy(1 / 1.2)} aria-label="Zoom out">
            <Minus size={18} />
          </button>
        </div>
        <button className={ctl} onClick={() => setMore((m) => !m)} aria-expanded={more} aria-pressed={more} aria-label="More view options">
          <MoreHorizontal size={18} className={cn('transition-transform duration-300', more && 'rotate-90')} />
        </button>
        <AnimatePresence initial={false}>
          {more && (
            <motion.div
              className="flex flex-col gap-2"
              initial={{ opacity: 0, y: -8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.9 }}
              transition={{ duration: 0.22, ease: [0.2, 0.8, 0.3, 1] }}
            >
              <button className={ctl} onClick={toggleFull} aria-label={full ? 'Exit fullscreen' : 'Fullscreen'} title={full ? 'Exit fullscreen' : 'Fullscreen'}>
                {full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
              </button>
              <DayNightButton className={ctl} />
              <button className={ctl} onClick={() => setWeather((w) => (w === 'clear' ? 'rain' : w === 'rain' ? 'snow' : 'clear'))} aria-label={`Weather: ${weather}. Change weather`} title={`Weather: ${weather}`}>
                {weather === 'clear' ? <Sun size={18} /> : weather === 'rain' ? <CloudRain size={18} /> : <CloudSnow size={18} />}
              </button>
              {onShare && (
                <button className={ctl} onClick={() => scene.current?.svg && onShare(scene.current.svg)} aria-label="Share your house" title="Share">
                  <Share2 size={18} />
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {extraControls && <div className="pointer-events-none absolute inset-x-3 bottom-3 grid grid-cols-1 items-end justify-items-center gap-2 lg:grid-cols-[1fr_auto_1fr] lg:justify-items-stretch [&>*]:pointer-events-auto">{extraControls}</div>}
    </div>
  );
}

/** Cycles Automatic → Morning → Afternoon → Sunset → Night (also in Settings → Appearance). */
export function DayNightButton({ className }: { className: string }) {
  const env = useSettings((s) => s.environment ?? 'auto');
  const set = useSettings((s) => s.set);
  const order = ['auto', 'morning', 'afternoon', 'sunset', 'night'] as const;
  const next = order[(order.indexOf(env) + 1) % order.length];
  const label = env === 'auto' ? 'Time of day: automatic' : `Time of day: ${env}`;
  return (
    <button className={cn(className, 'relative')} onClick={() => set({ environment: next })} aria-label={`${label}. Change time of day`} title={label}>
      {env === 'night' ? <Moon size={18} /> : env === 'sunset' ? <Sunset size={18} /> : env === 'morning' ? <Sunrise size={18} /> : <Clock3 size={18} />}
      {env !== 'auto' && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[var(--sl-yellow-strong)] ring-2 ring-card" />}
    </button>
  );
}
