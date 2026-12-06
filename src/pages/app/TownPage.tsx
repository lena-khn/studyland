/**
 * The live town.
 *
 *  - Real homes: the neighbourhood's residents' houses (as their privacy allows),
 *    loaded from the server and refreshed when an owner changes something.
 *  - Real people: everyone online here who chose to show their online status walks
 *    around with their own avatar and companion (Supabase Presence + Broadcast,
 *    see features/town/multiplayer.ts). Townsfolk without name tags are NPCs.
 *  - Click the ground to walk; click a building, home, bench or person for a
 *    small card with things to do.
 *  - One shared town clock for day & night (or your manual choice).
 *  - A minimal floating interface that can be hidden entirely.
 *
 * Guests and offline players get the same town with just their own home.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { Armchair, ChevronDown, Crosshair, Eye, EyeOff, Flag, Heart, Home, LocateFixed, Map as MapIcon, Minus, MoreHorizontal, Moon, Plus, Sun, Sunrise, Sunset, Users, X } from 'lucide-react';
import { HouseScene } from '@/engine/HouseScene';
import { unIso } from '@/engine/iso';
import { useGame } from '@/stores/game';
import { cloud } from '@/services/cloud';
import { useAuth } from '@/stores/auth';
import { useSettings } from '@/stores/settings';
import { useTimer } from '@/stores/timer';
import { useSound } from '@/stores/sound';
import { cloudEnabled } from '@/services/supabase';
import { friends, type PublicProfile } from '@/services/social';
import { useEvents, EVENT_KINDS } from '@/features/community/Events';
import { town, type Neighbourhood, type TownHome } from '@/services/town';
import { Button, Modal, Spinner } from '@/components/ui';
import { GardenBackdrop } from '@/components/GardenBackdrop';
import { cn } from '@/lib/utils';
import { isBreak } from '@/game/timer';
import { useDayPhase, useIdle, type DayPhase } from '@/world/daynight';
import { TOWN_VIEWBOX, TownWorld, plotCentre, plotVisibility, worldPoint, type PlotHome } from '@/features/town/TownWorld';
import { BUILDINGS } from '@/features/town/layout';
import { benchSeats, buildingDoor, findPath, getTownGrid, nearestWalkable, plotFront, pointAt, type Pt } from '@/features/town/pathing';
import { EMOTES, WALK_SPEED, cleanAvatar, cleanPet, useTownLive, type Emote, type PlayerAction, type PlayerSnapshot } from '@/features/town/multiplayer';
import { EmoteIcon, PlayersLayer, type PlayerEntry } from '@/features/town/Players';
import { TownLighting } from '@/features/town/lighting';
import { FloatingTimer } from '@/features/focus/FloatingTimer';
import { MiniAvatar } from '@/features/social/FriendsStudying';
import { ReportDialog } from './FriendsPage';
import { PLOTS } from '@/game/town';

const MIN_ZOOM = 0.7;
const MAX_ZOOM = 3.2;
const vb = TOWN_VIEWBOX;
const VB_CX = vb.x + vb.w / 2;
const VB_CY = vb.y + vb.h / 2;
const LOCAL_ID = 'me';
/** Idle this long at night and your character heads home to sleep. */
const SLEEP_AFTER_MS = 3 * 60_000;

interface Cam {
  x: number;
  y: number;
  s: number;
}

type Selection = { type: 'place'; id: string } | { type: 'home'; plot: number } | { type: 'player'; id: string } | null;
type Panel = 'hood' | 'online' | 'friends' | 'sky' | null;

/** What each public place is for. */
interface PlaceInfo {
  name: string;
  desc: string;
  actions: Array<{ label: string; run: 'focus' | 'route' | 'emote' | 'hood'; to?: string; location?: string; emote?: Emote }>;
}
const PLACES: Record<string, PlaceInfo> = {
  library: { name: 'Public Library', desc: 'Quiet tables under golden lamps. Start a focus session here with library ambience.', actions: [{ label: 'Study in the library', run: 'focus', location: 'library' }] },
  university: { name: 'University', desc: 'Lecture halls and the campus lawn. Plan your week or study on campus.', actions: [{ label: 'Study on campus', run: 'focus', location: 'campus' }, { label: 'Open planner', run: 'route', to: '/app/planner' }] },
  cafe: { name: 'Study Café', desc: 'Warm drinks and soft chatter. Focus with café ambience.', actions: [{ label: 'Study at the café', run: 'focus', location: 'cafe' }, { label: 'Order a cocoa', run: 'emote', emote: 'coffee' }] },
  community: { name: 'Community Hall', desc: 'Friendly, moderated discussions, house showcases and events.', actions: [{ label: 'Go inside', run: 'route', to: '/app/community' }] },
  shop: { name: 'Furniture Shop', desc: 'Furniture, decorations and building materials for your home.', actions: [{ label: 'Browse the shop', run: 'route', to: '/app/shop' }] },
  office: { name: 'Construction Office', desc: 'Expand your land and get building permits.', actions: [{ label: 'Land & permits', run: 'route', to: '/app/upgrades' }] },
  garden: { name: 'Botanical Garden', desc: 'A greenhouse of everything you’ve achieved so far.', actions: [{ label: 'See achievements', run: 'route', to: '/app/achievements' }] },
  showcase: { name: 'Town Hall Showcase', desc: 'Featured homes from across StudyLand.', actions: [{ label: 'Visit the showcase', run: 'route', to: '/app/showcase' }] },
  station: { name: 'Train Station', desc: 'Hop on a train to visit another neighbourhood.', actions: [{ label: 'Travel to a neighbourhood', run: 'hood' }, { label: 'Your journey so far', run: 'route', to: '/app/stats' }] },
  beachcafe: { name: 'Beach Café', desc: 'Study to the sound of waves.', actions: [{ label: 'Study by the sea', run: 'focus', location: 'beach' }] },
  fountain: { name: 'Town Square', desc: 'The heart of the neighbourhood. Toss a coin and make a wish.', actions: [{ label: 'Make a wish', run: 'emote', emote: 'sparkle' }] },
  gazebo: { name: 'Study Gazebo', desc: 'Community study rooms: join a public space or invite friends to a private room.', actions: [{ label: 'Find a study room', run: 'route', to: '/app/focus?together=1' }] },
  playground: { name: 'Playground', desc: 'Swings and slides. Your companion loves it here.', actions: [{ label: 'Play for a bit', run: 'emote', emote: 'cheer' }] },
};

const PHASE_ICON: Record<DayPhase, ReactNode> = { morning: <Sunrise size={18} />, afternoon: <Sun size={18} />, sunset: <Sunset size={18} />, night: <Moon size={18} /> };
const PHASE_LABEL: Record<DayPhase, string> = { morning: 'Morning', afternoon: 'Afternoon', sunset: 'Sunset', night: 'Night' };
const STATUS_TEXT: Record<PlayerSnapshot['status'], string> = { exploring: 'Exploring town', focusing: 'Focusing', break: 'On a break', resting: 'Resting at home' };

export default function TownPage() {
  const nav = useNavigate();
  const user = useAuth((s) => s.user);
  const house = useGame((s) => s.house);
  const localPlot = useGame((s) => s.profile.plotId) ?? 1;
  const displayName = useGame((s) => s.profile.displayName);
  const ageGroup = useGame((s) => s.profile.ageGroup);
  const avatar = useGame((s) => s.avatar);
  const companion = useGame((s) => s.companion);
  // walking around town is the public presence opt-in (enforced by RLS in migration 0013)
  const share = useSettings((s) => s.privacy.onlineVisibility === 'everyone');
  const setPrivacy = useSettings((s) => s.setPrivacy);
  const envMode = useSettings((s) => s.environment ?? 'auto');
  const setSettings = useSettings((s) => s.set);
  const timer = useTimer((s) => s.active);
  const phase = useDayPhase('town');
  const idle = useIdle(SLEEP_AFTER_MS);

  /* ───── neighbourhood ───── */
  const online = cloudEnabled && !!user && ageGroup !== 'child';
  const [mine, setMine] = useState<{ id: string; name: string; slot: number } | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [hoods, setHoods] = useState<Neighbourhood[]>([]);
  const [homes, setHomes] = useState<TownHome[]>([]);
  const [townErr, setTownErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(online);

  useEffect(() => {
    if (!online) return;
    let dead = false;
    setLoading(true);
    town
      .join()
      .then((j) => {
        if (dead) return;
        setMine({ id: j.instance_id, name: j.name, slot: j.slot });
        setViewing((v) => v ?? j.instance_id);
      })
      .catch((e) => !dead && setTownErr((e as Error).message))
      .finally(() => !dead && setLoading(false));
    return () => {
      dead = true;
    };
  }, [online]);

  const refreshHomes = useCallback(() => {
    if (!viewing) return;
    town.homes(viewing).then(setHomes).catch((e) => setTownErr((e as Error).message));
  }, [viewing]);
  useEffect(() => {
    refreshHomes();
    const t = window.setInterval(refreshHomes, 120_000);
    return () => window.clearInterval(t);
  }, [refreshHomes]);
  const loadHoods = useCallback(() => {
    if (online) town.list().then(setHoods).catch(() => undefined);
  }, [online]);
  useEffect(loadHoods, [loadHoods]);

  const atHome = !online || (!!mine && viewing === mine.id);
  const myPlot = online ? (atHome ? (mine?.slot ?? null) : null) : localPlot;
  const hoodName = online ? (hoods.find((h) => h.id === viewing)?.name ?? (atHome ? mine?.name : undefined) ?? 'Neighbourhood') : 'StudyLand Town';

  /* ───── friends & blocking ───── */
  const [friendList, setFriendList] = useState<PublicProfile[]>([]);
  const [blocked, setBlocked] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (!online) return;
    friends.list().then(setFriendList).catch(() => undefined);
    friends
      .blocked()
      .then((b) => setBlocked(new Set(b.map((x) => x.blocked))))
      .catch(() => undefined);
  }, [online]);
  const friendIds = useMemo(() => new Set(friendList.map((f) => f.id)), [friendList]);

  /* ───── me ───── */
  const myId = online ? user!.id : LOCAL_ID;
  const spawn = useCallback((): Pt => (myPlot ? plotFront(myPlot) : (buildingDoor('station') ?? [30, 17])), [myPlot]);
  const [emotesOpen, setEmotesOpen] = useState(false);
  const [mePos, setMePos] = useState<{ x: number; y: number; action: PlayerAction }>(() => {
    const [x, y] = spawn();
    return { x, y, action: 'stand' };
  });
  const mePosRef = useRef(mePos);
  mePosRef.current = mePos;
  // arrive at your front gate (or the station when visiting)
  useEffect(() => {
    const [x, y] = spawn();
    setMePos({ x, y, action: 'stand' });
  }, [viewing, spawn]);

  const studying = !!timer?.running && !isBreak(timer.mode);
  const resting = phase === 'night' && idle && !timer?.running;
  const status: PlayerSnapshot['status'] = resting ? 'resting' : timer?.running ? (isBreak(timer.mode) ? 'break' : 'focusing') : 'exploring';
  const meSnap = useMemo<PlayerSnapshot>(
    () => ({
      id: myId,
      name: displayName || 'You',
      username: null,
      avatar: cleanAvatar(avatar),
      pet: cleanPet(companion),
      status,
      x: mePos.x,
      y: mePos.y,
      action: studying && mePos.action === 'stand' ? 'study' : mePos.action,
      slot: myPlot,
    }),
    [myId, displayName, avatar, companion, status, mePos, studying, myPlot],
  );

  const houseRefresh = useRef(0);
  const lastHouseRefresh = useRef(0);
  useEffect(() => () => window.clearTimeout(houseRefresh.current), []);

  /* ───── appearing in town: saved to the server first (RLS in 0013 checks the saved setting) ───── */
  const [visBusy, setVisBusy] = useState(false);
  const setTownVisibility = useCallback(
    async (v: 'everyone' | 'friends') => {
      setTownErr(null);
      if (v !== 'everyone') setPrivacy({ onlineVisibility: v }); // hiding takes effect right away
      setVisBusy(true);
      const ok = await cloud.saveProfile({ privacy: { ...useSettings.getState().privacy, onlineVisibility: v } });
      setVisBusy(false);
      if (!ok) {
        setTownErr(v === 'everyone' ? 'Couldn’t turn on your town visibility. Please try again.' : 'Couldn’t save your visibility. You’re hidden on this device; please try again.');
        return;
      }
      if (v === 'everyone') setPrivacy({ onlineVisibility: v });
    },
    [setPrivacy],
  );

  const live = useTownLive({
    instanceId: online ? viewing : null,
    me: online ? meSnap : null,
    share,
    blocked,
    onHouseUpdated: useCallback(() => {
      // coalesce "my house changed" pings: at most one refresh every 10 s
      if (houseRefresh.current) return;
      const wait = Math.max(400, 10_000 - (Date.now() - lastHouseRefresh.current));
      houseRefresh.current = window.setTimeout(() => {
        houseRefresh.current = 0;
        lastHouseRefresh.current = Date.now();
        refreshHomes();
      }, wait);
    }, [refreshHomes]),
  });
  const { motions, updateMe, sendMove, sendEmote, sendHouseUpdated, pushEmote } = live;

  // keep presence in sync when status/look changes
  useEffect(() => {
    updateMe(meSnap);
  }, [meSnap, updateMe]);

  // tell neighbours when my house changes (after the cloud save has had time to land)
  const firstHouse = useRef(true);
  useEffect(() => {
    if (firstHouse.current) {
      firstHouse.current = false;
      return;
    }
    if (!atHome) return;
    const t = window.setTimeout(sendHouseUpdated, 3500);
    return () => window.clearTimeout(t);
  }, [house, atHome, sendHouseUpdated]);

  /* ───── homes on plots ───── */
  const plotHomes = useMemo(() => {
    const out: Record<number, PlotHome | undefined> = {};
    for (const h of homes) {
      if (h.slot === myPlot) continue;
      if (!h.visible && !h.is_friend) out[h.slot] = { kind: 'private' };
      else out[h.slot] = { kind: 'resident', name: h.display_name, layout: h.visible ? h.layout : null, featured: h.featured, friend: h.is_friend };
    }
    if (myPlot) out[myPlot] = { kind: 'me', layout: house };
    return out;
  }, [homes, myPlot, house]);
  const litHomes = useMemo(() => Object.keys(plotHomes).map(Number), [plotHomes]);

  /* ───── people ───── */
  const others = Object.values(live.players);
  const sleeping = useMemo(() => {
    const z = others.filter((p) => p.status === 'resting' && p.slot && !p.leaving).map((p) => p.slot!) as number[];
    if (resting && myPlot) z.push(myPlot);
    return z;
  }, [others, resting, myPlot]);
  const entries = useMemo<PlayerEntry[]>(() => {
    const list: PlayerEntry[] = others.filter((p) => p.status !== 'resting').map((p) => ({ snap: p, isMe: false, leaving: p.leaving, friend: friendIds.has(p.id) }));
    if (!resting) list.push({ snap: meSnap, isMe: true });
    return list;
  }, [others, resting, meSnap, friendIds]);
  const onlineCount = others.filter((p) => !p.leaving).length + (live.appearing ? 1 : 0);

  /* ───── camera (applied straight to the DOM so panning never re-renders the town) ───── */
  const svgRef = useRef<SVGSVGElement>(null);
  const camRef = useRef<SVGGElement>(null);
  const cam = useRef<Cam>({ x: 0, y: 0, s: 1 });
  const drag = useRef<{ id: number; x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const moved = useRef(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; s: number } | null>(null);
  const [follow, setFollow] = useState(true);
  const followRef = useRef(follow);
  followRef.current = follow;
  const cullTimer = useRef(0);

  const cull = useCallback(() => {
    window.clearTimeout(cullTimer.current);
    cullTimer.current = window.setTimeout(() => {
      const c = cam.current;
      const margin = 260 / c.s;
      const ids = new Set<number>();
      for (const p of PLOTS) {
        const w = plotCentre(p.id);
        const sx = c.x + VB_CX + c.s * (w.x - VB_CX);
        const sy = c.y + VB_CY + c.s * (w.y - VB_CY);
        if (sx > vb.x - margin && sx < vb.x + vb.w + margin && sy > vb.y - margin && sy < vb.y + vb.h + margin) ids.add(p.id);
      }
      plotVisibility.set(ids);
    }, 180);
  }, []);

  const apply = useCallback(
    (animate = false) => {
      const c = cam.current;
      const limX = (vb.w / 2) * c.s;
      const limY = (vb.h / 2) * c.s;
      c.x = Math.max(-limX, Math.min(limX, c.x));
      c.y = Math.max(-limY, Math.min(limY, c.y));
      const g = camRef.current;
      if (!g) return;
      g.style.transition = animate ? 'transform .55s cubic-bezier(.2,.8,.3,1)' : 'none';
      g.style.transform = `translate(${c.x}px, ${c.y}px) translate(${VB_CX}px, ${VB_CY}px) scale(${c.s}) translate(${-VB_CX}px, ${-VB_CY}px)`;
      cull();
    },
    [cull],
  );
  const toVB = useCallback((clientX: number, clientY: number) => {
    const m = svgRef.current?.getScreenCTM();
    if (!m) return { x: VB_CX, y: VB_CY };
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }, []);
  const zoomAt = useCallback(
    (f: number, px = VB_CX, py = VB_CY, animate = false) => {
      const c = cam.current;
      const s = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, c.s * f));
      const k = s / c.s;
      c.x = px - VB_CX - k * (px - VB_CX - c.x);
      c.y = py - VB_CY - k * (py - VB_CY - c.y);
      c.s = s;
      apply(animate);
    },
    [apply],
  );
  const focusOn = useCallback(
    (wx: number, wy: number, s = cam.current.s, animate = true) => {
      cam.current = { s, x: -(wx - VB_CX) * s, y: -(wy - VB_CY) * s };
      apply(animate);
    },
    [apply],
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = toVB(e.clientX, e.clientY);
      zoomAt(e.deltaY > 0 ? 0.9 : 1.1, p.x, p.y);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [toVB, zoomAt]);

  // start near you: a cozy zoom on phones, a wider view on big screens
  useEffect(() => {
    const narrow = (svgRef.current?.clientWidth ?? 1000) < 700;
    const w = worldPoint(mePos.x, mePos.y);
    focusOn(w.x, w.y, narrow ? 2.4 : 1.9, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewing]);

  const onMyPosition = useCallback(
    (x: number, y: number) => {
      if (!followRef.current || drag.current) return;
      const m = motions.current.get(myId);
      if (!m) return;
      const c = cam.current;
      const w = worldPoint(x, y);
      const tx = -(w.x - VB_CX) * c.s;
      const ty = -(w.y - VB_CY) * c.s;
      if (Math.abs(tx - c.x) < 0.5 && Math.abs(ty - c.y) < 0.5) return;
      c.x += (tx - c.x) * 0.06;
      c.y += (ty - c.y) * 0.06;
      apply();
    },
    [apply, motions, myId],
  );

  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved.current = false;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), s: cam.current.s };
      drag.current = null;
      return;
    }
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: cam.current.x, cy: cam.current.y, moved: false };
  };
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = toVB((a.x + b.x) / 2, (a.y + b.y) / 2);
      moved.current = true;
      zoomAt((pinch.current.s * (d / pinch.current.d)) / cam.current.s, mid.x, mid.y);
      return;
    }
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 6) {
      d.moved = true;
      moved.current = true;
      setFollow(false);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    if (!d.moved) return;
    const m = svgRef.current?.getScreenCTM();
    const k = m ? 1 / m.a : 1;
    cam.current.x = d.cx + (e.clientX - d.x) * k;
    cam.current.y = d.cy + (e.clientY - d.y) * k;
    apply();
  };
  const onUp = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    drag.current = null;
    window.setTimeout(() => (moved.current = false), 0);
  };
  const onKey = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (e.target !== e.currentTarget) return;
    const step = 60;
    const k: Record<string, () => void> = {
      ArrowLeft: () => (cam.current.x += step),
      ArrowRight: () => (cam.current.x -= step),
      ArrowUp: () => (cam.current.y += step),
      ArrowDown: () => (cam.current.y -= step),
      '+': () => zoomAt(1.2, VB_CX, VB_CY, true),
      '=': () => zoomAt(1.2, VB_CX, VB_CY, true),
      '-': () => zoomAt(1 / 1.2, VB_CX, VB_CY, true),
    };
    if (k[e.key]) {
      e.preventDefault();
      setFollow(false);
      k[e.key]();
      apply(true);
    }
  };

  /* ───── walking ───── */
  const currentPos = useCallback((): Pt => {
    const m = motions.current.get(myId);
    if (m) {
      const p = pointAt(m.path, ((performance.now() - m.t0) / 1000) * WALK_SPEED);
      return [p.x, p.y];
    }
    return [mePosRef.current.x, mePosRef.current.y];
  }, [motions, myId]);

  const walkTo = useCallback(
    (to: Pt, then: PlayerAction = 'stand', exact = false) => {
      const g = getTownGrid();
      const from = currentPos();
      const path = findPath(g, from, to);
      if (!path) return false;
      if (exact) path.push(to);
      motions.current.set(myId, { path, t0: performance.now(), then });
      setMePos({ x: from[0], y: from[1], action: 'stand' });
      sendMove(path, then);
      setFollow(true);
      return true;
    },
    [currentPos, motions, myId, sendMove],
  );

  const onArrive = useCallback(
    (id: string, at: Pt, then: PlayerAction) => {
      if (id !== myId) return;
      const m = motions.current.get(myId);
      if (m) motions.current.delete(myId);
      setMePos({ x: at[0], y: at[1], action: then });
    },
    [motions, myId],
  );

  const toWorld = (clientX: number, clientY: number) => {
    const p = toVB(clientX, clientY);
    const c = cam.current;
    const wx = (p.x - VB_CX - c.x) / c.s + VB_CX;
    const wy = (p.y - VB_CY - c.y) / c.s + VB_CY;
    return unIso(wx, wy, 0);
  };
  const onWorldClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (moved.current) return;
    if ((e.target as Element).closest('[data-hit]')) return;
    const t = toWorld(e.clientX, e.clientY);
    const g = getTownGrid();
    const dest = nearestWalkable(g, t.x, t.y, 3);
    if (!dest) return;
    setSel(null);
    walkTo(dest);
  };

  /* ───── selection ───── */
  const [sel, setSel] = useState<Selection>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [visit, setVisit] = useState<{ title: string; layout: HouseLayoutLike | null; view: 'exterior' | 'interior'; loading?: boolean; error?: string } | null>(null);
  const [report, setReport] = useState<{ type: 'user' | 'house'; id: string; userId?: string; label: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const flash = (msg: string) => {
    setNote(msg);
    window.setTimeout(() => setNote((n) => (n === msg ? null : n)), 3200);
  };

  const onBuilding = useCallback(
    (id: string) => {
      if (moved.current) return;
      setSel({ type: 'place', id });
      const door = buildingDoor(id);
      const b = BUILDINGS.find((q) => q.id === id);
      const target: Pt | null = door ?? (id === 'fountain' ? [20.3, 13.8] : id === 'gazebo' ? [19.6, 17.6] : id === 'playground' ? [14, 18.3] : b ? [b.x, b.y] : null);
      if (target) walkTo(target);
    },
    [walkTo],
  );
  const onHome = useCallback(
    (plot: number) => {
      if (moved.current) return;
      setSel({ type: 'home', plot });
      walkTo(plotFront(plot));
    },
    [walkTo],
  );
  const onBench = useCallback(
    (i: number) => {
      if (moved.current) return;
      const seat = benchSeats()[i];
      if (seat) walkTo(seat.seat, 'sit', true);
      setSel(null);
    },
    [walkTo],
  );
  const onSelectPlayer = useCallback((id: string) => setSel(id === myId ? null : { type: 'player', id }), [myId]);
  const onHover = useCallback((id: string | null) => setHover(id), []);

  const doEmote = (e: Emote) => {
    if (online) sendEmote(e);
    else pushEmote(myId, e);
  };

  const findMe = () => {
    const [x, y] = currentPos();
    const w = worldPoint(x, y);
    setFollow(true);
    focusOn(w.x, w.y, Math.max(cam.current.s, 1.6));
  };
  const findPerson = (p: PlayerSnapshot) => {
    const m = motions.current.get(p.id);
    const pos = m ? pointAt(m.path, ((performance.now() - m.t0) / 1000) * WALK_SPEED) : { x: p.x, y: p.y };
    const w = worldPoint(pos.x, pos.y);
    setFollow(false);
    focusOn(w.x, w.y, Math.max(cam.current.s, 1.8));
  };

  const travel = async (id: string) => {
    setPanel(null);
    setSel(null);
    if (id === viewing) return;
    setHomes([]);
    setViewing(id);
  };
  const moveHomeHere = async () => {
    if (!viewing) return;
    try {
      const slot = await town.moveHome(viewing);
      const h = hoods.find((x) => x.id === viewing);
      setMine({ id: viewing, name: h?.name ?? hoodName, slot });
      refreshHomes();
      loadHoods();
      flash(`Welcome home to ${h?.name ?? 'your new neighbourhood'}!`);
    } catch (e) {
      flash((e as Error).message);
    }
  };

  const openHouse = async (title: string, layout: HouseLayoutLike | null, userId?: string | null) => {
    if (layout) return setVisit({ title, layout, view: 'exterior' });
    if (!userId) return;
    setVisit({ title, layout: null, view: 'exterior', loading: true });
    try {
      const h = await friends.visitHouse(userId);
      setVisit({ title, layout: h?.layout ?? null, view: 'exterior', error: h ? undefined : 'This house isn’t shared with you.' });
    } catch (e) {
      setVisit({ title, layout: null, view: 'exterior', error: (e as Error).message });
    }
  };

  const runPlace = (a: PlaceInfo['actions'][number]) => {
    if (a.run === 'focus') {
      useTimer.getState().setMeta({ location: a.location ?? 'home' });
      nav('/app/focus');
    } else if (a.run === 'route' && a.to) nav(a.to);
    else if (a.run === 'emote' && a.emote) doEmote(a.emote);
    else if (a.run === 'hood') {
      if (!online) flash('Sign in to visit other neighbourhoods.');
      else setPanel('hood');
    }
  };

  const playAmbience = () => {
    const s = useSound.getState();
    s.loadPreset(phase === 'night' ? 'starry-night' : phase === 'morning' ? 'seaside' : 'cozy-cafe');
    s.setPlaying(true);
    flash(phase === 'night' ? 'Crickets and a soft night breeze' : 'Town ambience on');
  };

  const selPlayer = sel?.type === 'player' ? live.players[sel.id] : undefined;
  const selHome = sel?.type === 'home' ? { plot: sel.plot, data: homes.find((h) => h.slot === sel.plot), local: plotHomes[sel.plot] } : undefined;
  const selPlace = sel?.type === 'place' ? PLACES[sel.id] : undefined;
  const hovered = hover ? (PLACES[hover]?.name ?? null) : null;

  const players = <PlayersLayer players={entries} motions={motions} emotes={live.emotes} night={phase === 'night'} onSelect={onSelectPlayer} onArrive={onArrive} onMyPosition={onMyPosition} />;
  const lighting = <TownLighting phase={phase} homes={litHomes} />;

  return (
    <div className="relative h-[calc(100dvh-62px)] overflow-hidden rounded-[1.5rem] md:h-[calc(100dvh-100px)]">
      <GardenBackdrop variant="sky" tod={phase === 'night' ? 'night' : phase === 'sunset' ? 'sunset' : 'day'} className="h-full w-full">
        <svg
          ref={svgRef}
          viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
          className="h-full w-full cursor-pointer touch-none select-none active:cursor-grabbing"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onClick={onWorldClick}
          onKeyDown={onKey}
          tabIndex={0}
          role="application"
          aria-label="Town map. Click the ground to walk there, drag to pan, scroll or pinch to zoom. Buildings, homes, benches and people are buttons."
        >
          <g ref={camRef}>
            <TownWorld
              homes={plotHomes}
              phase={phase}
              sleeping={sleeping}
              streetLabels={!online}
              onHome={onHome}
              onBuilding={onBuilding}
              onBench={onBench}
              onHover={onHover}
              players={players}
              lighting={lighting}
            />
          </g>
        </svg>
      </GardenBackdrop>

      {loading && (
        <div className="absolute inset-0 grid place-items-center bg-[#fbf5ea]/60 backdrop-blur-sm">
          <Spinner label="Walking into town" />
        </div>
      )}

      {hidden ? (
        <button onClick={() => setHidden(false)} className={cn(fab, 'absolute right-3 top-3')} aria-label="Show the interface" title="Show the interface">
          <Eye size={18} />
        </button>
      ) : (
        <>
          {/* top bar */}
          <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
            <div className="pointer-events-auto flex flex-col items-start gap-2">
              <button onClick={() => setPanel(panel === 'hood' ? null : 'hood')} className={cn(chip, 'pl-2 pr-3')} aria-expanded={panel === 'hood'}>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-mint">
                  <MapIcon size={16} />
                </span>
                <span className="text-left leading-tight">
                  <span className="block font-display text-[1.05rem] font-semibold">{hoodName}</span>
                  <span className="block text-[11px] font-extrabold uppercase tracking-wide text-muted">{!online ? 'Exploring offline' : atHome ? 'Your neighbourhood' : 'Visiting'}</span>
                </span>
                {online && <ChevronDown size={16} className="text-muted" />}
              </button>
              {hovered && <span className="anim-rise rounded-full bg-card/90 px-3 py-1 text-sm font-extrabold shadow-soft backdrop-blur">{hovered}</span>}
              {online && <TownEventChip />}
              {(live.state === 'reconnecting' || live.state === 'watching' || live.state === 'denied' || townErr) && (
                <span className="rounded-full bg-butter/90 px-3 py-1 text-xs font-extrabold shadow-soft">
                  {townErr ??
                    (live.state === 'reconnecting'
                      ? 'Reconnecting…'
                      : live.state === 'denied'
                        ? 'You’re looking around privately: your town visibility hasn’t reached the server yet.'
                        : 'This neighbourhood is busy, so you’re looking around without appearing.')}
                </span>
              )}
            </div>
            <div className="pointer-events-auto flex items-center gap-2">
              <button onClick={() => setPanel(panel === 'online' ? null : 'online')} className={cn(chip, 'px-3')} aria-expanded={panel === 'online'} aria-label={`${onlineCount} people online here`}>
                <span className={cn('h-2.5 w-2.5 rounded-full', live.state === 'live' ? 'bg-[#38a853] shadow-[0_0_0_3px_rgba(56,168,83,.2)]' : 'bg-ink/25')} />
                <span className="font-extrabold tabular-nums">{onlineCount}</span>
                <span className="hidden text-sm font-bold text-muted sm:inline">online</span>
              </button>
              {online && (
                <button onClick={() => setPanel(panel === 'friends' ? null : 'friends')} className={fab} aria-label="Friends" title="Friends" aria-expanded={panel === 'friends'}>
                  <Users size={18} />
                </button>
              )}
              <button onClick={() => setPanel(panel === 'sky' ? null : 'sky')} className={fab} aria-label={`Time of day: ${PHASE_LABEL[phase]}`} title="Day & night" aria-expanded={panel === 'sky'}>
                {PHASE_ICON[phase]}
              </button>
              <button onClick={() => setHidden(true)} className={fab} aria-label="Hide the interface" title="Hide the interface">
                <EyeOff size={18} />
              </button>
            </div>
          </div>

          {/* panels */}
          {panel && <div className="absolute inset-0" onClick={() => setPanel(null)} aria-hidden />}
          {panel === 'hood' && (
            <Pop className="left-3 top-[4.6rem]" title="Neighbourhoods" onClose={() => setPanel(null)}>
              {!online ? (
                <p className="text-sm text-muted">{ageGroup === 'child' ? 'The shared town is for ages 13 and up — your own land is always yours to enjoy.' : 'Sign in to live in a real neighbourhood with other StudyLand players.'}</p>
              ) : (
                <>
                  <p className="mb-2 text-sm text-muted">Small neighbourhoods of 12 homes. Ones with friends come first.</p>
                  <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
                    {hoods.map((h) => (
                      <li key={h.id}>
                        <button onClick={() => travel(h.id)} className={cn('flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left transition-colors', h.id === viewing ? 'bg-mint' : 'hover:bg-ink/[0.05]')}>
                          <span>
                            <span className="block font-extrabold">
                              {h.name} {h.mine && <span className="text-xs font-bold text-leaf">· home</span>}
                            </span>
                            <span className="text-xs text-muted">
                              {h.residents}/12 homes{h.friends ? ` · ${h.friends} friend${h.friends > 1 ? 's' : ''}` : ''}
                              {h.featured ? ` · ${h.featured} featured` : ''}
                            </span>
                          </span>
                          {h.id === viewing && <span className="text-xs font-extrabold">Here</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                  {!atHome && mine && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" onClick={() => travel(mine.id)}>
                        <Home size={14} /> Go home
                      </Button>
                      {(hoods.find((h) => h.id === viewing)?.residents ?? 12) < 12 && (
                        <Button size="sm" variant="soft" onClick={moveHomeHere}>
                          Move my home here
                        </Button>
                      )}
                    </div>
                  )}
                </>
              )}
            </Pop>
          )}
          {panel === 'online' && (
            <Pop className="right-3 top-[4.2rem]" title="Here right now" onClose={() => setPanel(null)}>
              {!online ? (
                <p className="text-sm text-muted">You’re exploring offline. Sign in to meet neighbours who are online.</p>
              ) : (
                <>
                  {!share && (
                    <div className="mb-3 rounded-2xl bg-butter/60 p-3 text-sm">
                      <p className="font-bold">You’re looking around privately — others can’t see you.</p>
                      <button className="mt-1 font-extrabold text-leaf underline decoration-2 underline-offset-2" disabled={visBusy} onClick={() => void setTownVisibility('everyone')}>
                        {visBusy ? 'Saving…' : 'Show me in town'}
                      </button>
                    </div>
                  )}
                  {others.filter((p) => !p.leaving).length === 0 ? (
                    <p className="text-sm text-muted">Nobody else is out walking right now. Homes stay visible while their owners are away.</p>
                  ) : (
                    <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
                      {others
                        .filter((p) => !p.leaving)
                        .map((p) => (
                          <li key={p.id} className="flex items-center gap-2 rounded-2xl px-1.5 py-1 hover:bg-ink/[0.04]">
                            <MiniAvatar cfg={p.avatar} size={32} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-extrabold">
                                {p.name} {friendIds.has(p.id) && <Heart size={11} className="inline fill-[#f2849f] text-[#f2849f]" />}
                              </span>
                              <span className="text-xs text-muted">{STATUS_TEXT[p.status]}</span>
                            </span>
                            {p.status !== 'resting' && (
                              <Button size="sm" variant="ghost" onClick={() => findPerson(p)}>
                                Find
                              </Button>
                            )}
                          </li>
                        ))}
                    </ul>
                  )}
                  {share && (
                    <button className="mt-2 text-xs font-bold text-muted underline" disabled={visBusy} onClick={() => void setTownVisibility('friends')}>
                      Hide me from town
                    </button>
                  )}
                  <p className="mt-3 text-xs text-muted">People with name tags are real players. Townsfolk without tags are friendly NPCs.</p>
                </>
              )}
            </Pop>
          )}
          {panel === 'friends' && (
            <Pop className="right-3 top-[4.2rem]" title="Friends" onClose={() => setPanel(null)}>
              {friendList.length === 0 ? (
                <p className="text-sm text-muted">
                  No friends yet.{' '}
                  <button className="font-extrabold text-leaf underline" onClick={() => nav('/app/friends')}>
                    Find friends
                  </button>
                </p>
              ) : (
                <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
                  {friendList.map((f) => {
                    const here = live.players[f.id];
                    return (
                      <li key={f.id} className="flex items-center gap-2 rounded-2xl px-1.5 py-1 hover:bg-ink/[0.04]">
                        <MiniAvatar cfg={f.avatar} size={32} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-extrabold">{f.display_name}</span>
                          <span className="text-xs text-muted">{here && !here.leaving ? `In town · ${STATUS_TEXT[here.status].toLowerCase()}` : 'Not in this neighbourhood'}</span>
                        </span>
                        {here && !here.leaving && here.status !== 'resting' ? (
                          <Button size="sm" variant="ghost" onClick={() => findPerson(here)}>
                            Find
                          </Button>
                        ) : (
                          <Button size="sm" variant="ghost" onClick={() => openHouse(`${f.display_name}’s house`, null, f.id)}>
                            Visit
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Pop>
          )}
          {panel === 'sky' && (
            <Pop className="right-3 top-[4.2rem]" title="Day & night" onClose={() => setPanel(null)}>
              <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Environment">
                {(['auto', 'morning', 'afternoon', 'sunset', 'night'] as const).map((m) => (
                  <button
                    key={m}
                    role="radio"
                    aria-checked={envMode === m}
                    onClick={() => setSettings({ environment: m })}
                    className={cn('flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-extrabold transition-colors', m === 'auto' && 'col-span-2', envMode === m ? 'bg-mint' : 'bg-ink/[0.04] hover:bg-ink/[0.08]')}
                  >
                    {m === 'auto' ? <Sun size={16} /> : PHASE_ICON[m]}
                    {m === 'auto' ? `Automatic (town clock: ${PHASE_LABEL[phase].toLowerCase()})` : PHASE_LABEL[m]}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted">Everyone in town shares one clock; your own land follows your local time. A manual choice applies to both.</p>
              <Button size="sm" variant="soft" className="mt-3 w-full" onClick={playAmbience}>
                Play {phase === 'night' ? 'night' : 'town'} ambience
              </Button>
            </Pop>
          )}

          {/* selection card */}
          {sel && (selPlace || selHome || selPlayer) && (
            <div className="anim-rise absolute inset-x-3 bottom-40 z-10 mx-auto max-w-sm rounded-[1.6rem] bg-card/95 p-4 shadow-lift backdrop-blur md:bottom-20">
              <button className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-ink/[0.06]" onClick={() => setSel(null)} aria-label="Close">
                <X size={16} />
              </button>
              {selPlace && (
                <>
                  <h2 className="pr-8 text-xl leading-tight">{selPlace.name}</h2>
                  <p className="mt-1 text-sm text-muted">{selPlace.desc}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selPlace.actions.map((a, i) => (
                      <Button key={a.label} size="sm" variant={i === 0 ? 'primary' : 'secondary'} onClick={() => runPlace(a)}>
                        {a.label}
                      </Button>
                    ))}
                  </div>
                </>
              )}
              {selHome && <HomeCard sel={selHome} me={myPlot === selHome.plot} onOpen={openHouse} onNav={nav} onReport={setReport} onFlash={flash} />}
              {selPlayer && (
                <>
                  <div className="flex items-center gap-3 pr-8">
                    <MiniAvatar cfg={selPlayer.avatar} size={46} />
                    <div className="min-w-0">
                      <h2 className="truncate text-xl leading-tight">{selPlayer.name}</h2>
                      <p className="text-sm text-muted">
                        {selPlayer.username ? `@${selPlayer.username} · ` : ''}
                        {STATUS_TEXT[selPlayer.status]}
                        {selPlayer.pet?.name ? ` with ${selPlayer.pet.name}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => doEmote('wave')}>
                      Wave
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => walkTo([selPlayer.x + 0.8, selPlayer.y + 0.4])}>
                      Walk over
                    </Button>
                    {selPlayer.slot && plotHomes[selPlayer.slot]?.kind === 'resident' && (
                      <Button size="sm" variant="secondary" onClick={() => onHome(selPlayer.slot!)}>
                        <Home size={14} /> Their house
                      </Button>
                    )}
                    {friendIds.has(selPlayer.id) && (
                      <Button size="sm" variant="secondary" onClick={() => nav('/app/focus?together=1')}>
                        Study together
                      </Button>
                    )}
                    <span className="ml-auto flex gap-1">
                      <Button size="sm" variant="ghost" aria-label="Report" onClick={() => setReport({ type: 'user', id: selPlayer.id, userId: selPlayer.id, label: selPlayer.name })}>
                        <Flag size={14} />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          try {
                            await friends.block(selPlayer.id);
                            setBlocked((b) => new Set([...b, selPlayer.id]));
                            setSel(null);
                            flash('Blocked. You won’t see each other anywhere in StudyLand.');
                          } catch (e) {
                            flash((e as Error).message);
                          }
                        }}
                      >
                        Block
                      </Button>
                    </span>
                  </div>
                </>
              )}
            </div>
          )}

          {note && (
            <div className="anim-rise pointer-events-none absolute inset-x-0 top-20 mx-auto w-fit rounded-full bg-card/95 px-4 py-2 text-sm font-extrabold shadow-lift" role="status">
              {note}
            </div>
          )}

          {/* map controls */}
          <div className="absolute right-3 top-1/2 flex -translate-y-1/2 flex-col gap-2" role="group" aria-label="Map controls">
            <button onClick={findMe} className={cn(fab, follow && 'bg-mint')} aria-label="Find me and follow" title="Find me">
              <Crosshair size={18} />
            </button>
            <button onClick={() => zoomAt(1.25, VB_CX, VB_CY, true)} className={fab} aria-label="Zoom in" title="Zoom in">
              <Plus size={18} />
            </button>
            <button onClick={() => zoomAt(1 / 1.25, VB_CX, VB_CY, true)} className={fab} aria-label="Zoom out" title="Zoom out">
              <Minus size={18} />
            </button>
            <button
              onClick={() => {
                setFollow(false);
                cam.current = { x: 0, y: 0, s: 1 };
                apply(true);
              }}
              className={fab}
              aria-label="Whole town"
              title="Whole town"
            >
              <LocateFixed size={18} />
            </button>
          </div>
          {/* bottom: timer · emotes */}
          <div className="pointer-events-none absolute inset-x-3 bottom-24 flex items-end gap-2 md:bottom-4">
            <div className="pointer-events-auto hidden shrink-0 lg:block">
              <FloatingTimer />
            </div>
            <div className="sl-noscrollbar sl-hud pointer-events-auto mx-auto flex min-w-0 max-w-full items-center gap-0.5 overflow-x-auto rounded-full p-1" role="toolbar" aria-label="Emotes">
              {/* Three favourites up front; the rest wait behind "more" (progressive disclosure). */}
              {(emotesOpen ? EMOTES : EMOTES.slice(0, 3)).map((e) => (
                <button key={e} onClick={() => doEmote(e)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full transition-transform hover:-translate-y-0.5 hover:bg-ink/[0.06] active:scale-90" aria-label={`Emote: ${e}`} title={e[0].toUpperCase() + e.slice(1)}>
                  <svg viewBox="0 0 16 16" width={22} height={22} aria-hidden>
                    <EmoteIcon emote={e} />
                  </svg>
                </button>
              ))}
              <button
                onClick={() => setMePos((p) => ({ ...p, action: p.action === 'sit' ? 'stand' : 'sit' }))}
                className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors', mePos.action === 'sit' ? 'bg-mint' : 'hover:bg-ink/[0.06]')}
                aria-label={mePos.action === 'sit' ? 'Stand up' : 'Sit down'}
                aria-pressed={mePos.action === 'sit'}
                title={mePos.action === 'sit' ? 'Stand up' : 'Sit down'}
              >
                <Armchair size={18} />
              </button>
              <button
                onClick={() => setEmotesOpen((o) => !o)}
                className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-ink/[0.06] hover:text-ink', emotesOpen && 'bg-ink/[0.06]')}
                aria-expanded={emotesOpen}
                aria-label={emotesOpen ? 'Fewer emotes' : 'More emotes'}
                title={emotesOpen ? 'Fewer emotes' : 'More emotes'}
              >
                <MoreHorizontal size={18} className={cn('transition-transform duration-300', emotesOpen && 'rotate-90')} />
              </button>
            </div>
          </div>
        </>
      )}

      <Modal open={!!visit} onClose={() => setVisit(null)} title={visit?.title ?? ''} wide>
        {visit?.loading ? (
          <Spinner label="Knocking on the door" />
        ) : visit?.layout ? (
          <>
            <div className="mb-2 flex gap-1 rounded-full bg-ink/[0.05] p-1" role="tablist">
              {(['exterior', 'interior'] as const).map((v) => (
                <button key={v} role="tab" aria-selected={visit.view === v} onClick={() => setVisit({ ...visit, view: v })} className={cn('flex-1 rounded-full py-1.5 text-sm font-extrabold capitalize', visit.view === v ? 'bg-white shadow-soft dark:bg-card' : 'text-muted')}>
                  {v === 'exterior' ? 'Outside' : 'Inside'}
                </button>
              ))}
            </div>
            <div className="overflow-hidden rounded-[1.5rem] bg-sky/50 p-2">
              <HouseScene house={visit.layout} view={visit.view} interactive={false} className="h-80 w-full" />
            </div>
          </>
        ) : (
          <p className="text-muted">{visit?.error}</p>
        )}
      </Modal>
      <ReportDialog target={report} onClose={() => setReport(null)} />
    </div>
  );
}

type HouseLayoutLike = NonNullable<TownHome['layout']>;

const chip = 'flex items-center gap-2 rounded-full bg-card/90 py-1.5 shadow-lift backdrop-blur transition hover:-translate-y-0.5';
const fab = 'grid h-11 w-11 place-items-center rounded-full bg-card/90 text-ink shadow-lift backdrop-blur transition hover:-translate-y-0.5 hover:bg-mint';

function Pop({ title, className, onClose, children }: { title: string; className?: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className={cn('anim-rise absolute z-20 w-[min(22rem,calc(100vw-1.5rem))] rounded-[1.6rem] bg-card/95 p-4 shadow-lift backdrop-blur', className)} role="dialog" aria-label={title}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg">{title}</h2>
        <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-ink/[0.06]" aria-label="Close">
          <X size={16} />
        </button>
      </div>
      {children}
    </div>
  );
}

function HomeCard({
  sel,
  me,
  onOpen,
  onNav,
  onReport,
  onFlash,
}: {
  sel: { plot: number; data?: TownHome; local?: PlotHome };
  me: boolean;
  onOpen: (title: string, layout: HouseLayoutLike | null, userId?: string | null) => void;
  onNav: (to: string) => void;
  onReport: (r: { type: 'house'; id: string; userId?: string; label: string }) => void;
  onFlash: (m: string) => void;
}) {
  const [loved, setLoved] = useState(false);
  if (me)
    return (
      <>
        <h2 className="pr-8 text-xl leading-tight">Your home</h2>
        <p className="mt-1 text-sm text-muted">Neighbours see it as your privacy settings allow.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => onNav('/app')}>
            <Home size={14} /> Go inside
          </Button>
          <Button size="sm" variant="secondary" onClick={() => onNav('/app/build')}>
            Decorate
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onNav('/app/settings')}>
            Privacy
          </Button>
        </div>
      </>
    );
  const d = sel.data;
  if (!d || sel.local?.kind === 'private' || (!d.visible && !d.is_friend))
    return (
      <>
        <h2 className="pr-8 text-xl leading-tight">A neighbour’s home</h2>
        <p className="mt-1 text-sm text-muted">This neighbour keeps their house private.</p>
      </>
    );
  const name = d.display_name ?? 'Neighbour';
  return (
    <>
      <div className="flex items-center gap-3 pr-8">
        <MiniAvatar cfg={d.avatar} size={46} />
        <div className="min-w-0">
          <h2 className="truncate text-xl leading-tight">{name}’s home</h2>
          <p className="text-sm text-muted">
            {d.username ? `@${d.username}` : ''}
            {d.is_friend ? `${d.username ? ' · ' : ''}Friend` : ''}
            {d.featured ? ' · Featured' : ''}
          </p>
        </div>
      </div>
      {d.visible && (
        <p className="mt-2 text-sm text-muted">
          {d.land_size ? `${d.land_size}×${d.land_size} land · ` : ''}
          {d.item_count ?? 0} things placed
          {d.updated_at ? ` · updated ${formatDistanceToNow(new Date(d.updated_at), { addSuffix: true })}` : ''}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => onOpen(`${name}’s home`, d.layout, d.user_id)} disabled={!d.layout && !d.is_friend}>
          Visit house
        </Button>
        {d.user_id && d.visible && (
          <Button
            size="sm"
            variant={loved ? 'leaf' : 'secondary'}
            onClick={async () => {
              try {
                await friends.reactHouse(d.user_id!, 'heart');
                setLoved(true);
              } catch (e) {
                onFlash((e as Error).message);
              }
            }}
          >
            <Heart size={14} /> {loved ? 'Loved' : 'Love it'}
          </Button>
        )}
        {d.user_id && (
          <Button size="sm" variant="ghost" className="ml-auto" aria-label="Report house" onClick={() => onReport({ type: 'house', id: d.user_id!, userId: d.user_id!, label: `${name}’s house` })}>
            <Flag size={14} />
          </Button>
        )}
      </div>
    </>
  );
}

/** A live community event, shown as a festival chip in town (only while one is running). */
function TownEventChip() {
  const { list } = useEvents(null);
  const live = list?.find((e) => e.live);
  if (!live) return null;
  return (
    <Link to="/app/community" className="anim-rise flex items-center gap-2 rounded-full bg-butter px-3 py-1.5 text-sm font-extrabold shadow-soft">
      <span aria-hidden>{EVENT_KINDS[live.kind].glyph}</span>
      <span className="max-w-[14rem] truncate">{live.title}</span>
      <span className="rounded-full bg-white/70 px-2 text-xs">{live.joined ? `${live.my_minutes} min` : 'Join'}</span>
    </Link>
  );
}
