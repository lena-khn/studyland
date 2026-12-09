/**
 * Development-only art and layout check for the study café (not routed in
 * production builds). Renders the real scene and the real HUD with sample
 * people, so the room can be reviewed in every mood, phase and head count
 * without a Supabase project. The dev strip (top, collapsible) never appears
 * in a real room.
 */
import { useEffect, useMemo, useState } from 'react';
import { HAIR_COLORS, OUTFIT_COLORS, SKIN_TONES, DEFAULT_AVATAR, type AvatarConfig, type CompanionKind } from '@/assets/characters';
import { STUDY_PLACES, signatureMood } from '@/features/studyroom/themes';
import { StudyScene, type ScenePerson, type ScenePhase, type StudyActivity } from '@/features/studyroom/StudyScene';
import type { CafeMood } from '@/features/studyroom/cafe/CafeArt';
import type { CameraApi } from '@/features/studyroom/cafe/camera';
import type { ReactionId } from '@/features/studyroom/reactions';
import { phraseText, SAY_MS, type PhraseId } from '@/features/studyroom/quickchat';
import { X } from 'lucide-react';
import { roomPhase } from '@/features/community/rules';
import type { RoomLighting } from '@/services/social';
import { ActivityPicker, ChatButton, HudButton, HudPanel, QuickPhrases, SayLog, PeopleCluster, ReactionPicker, RoomInfo, ShowUiButton, TimerHud, Toolbar, ViewSettings, WaitingHud, ZoomControls, type ToolPanel } from '@/features/studyroom/RoomHud';

const HAIRS = ['bob', 'long', 'buns', 'curly', 'pony', 'short', 'braids', 'puffs'] as const;
const PETS: CompanionKind[] = ['cat', 'panda', 'bunny', 'capybara', 'fox', 'dog', 'hamster', 'duckling', 'bear', 'llama', 'penguin', 'frog'];
const ACTS: StudyActivity[] = ['write', 'type', 'read', 'sip', 'think'];
const NAMES = ['You', 'Mina', 'Theo', 'Aiko', 'Sam', 'Noor', 'Lucas', 'Iris', 'Jun', 'Priya', 'Ezra', 'Lena', 'Omar', 'Yuki', 'Rosa', 'Kai', 'Ada', 'Finn'];

export default function SceneGallery() {
  const [mood, setMood] = useState<CafeMood>('day');
  const [place, setPlace] = useState(() => new URLSearchParams(location.search).get('place') ?? 'cafe');
  const [phase, setPhase] = useState<ScenePhase>('focus');
  const [n, setN] = useState(7);
  const [seatOf, setSeatOf] = useState<Record<string, number>>({});
  const [clock, setClock] = useState(Date.now());
  const [since] = useState(() => Date.now());
  const [panel, setPanel] = useState<ToolPanel>(null);
  const [corner, setCorner] = useState<'view' | null>(null);
  const [act, setAct] = useState<StudyActivity>('write');
  const [hud, setHud] = useState(true);
  const [dev, setDev] = useState(true);
  const [choosing, setChoosing] = useState(false);
  const [names, setNames] = useState(false);
  const [camera, setCamera] = useState<CameraApi | null>(null);
  const [t0] = useState(() => Date.now() - 7 * 60_000);
  const [reactions, setReactions] = useState<Array<{ key: number; from: string; kind: ReactionId }>>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [says, setSays] = useState<Array<{ key: number; from: string; phrase: PhraseId; at: number }>>([]);
  const say = (from: string, phrase: PhraseId) => {
    const m = { key: Date.now() + Math.random(), from, phrase, at: Date.now() };
    setSays((x) => [...x.slice(-29), m]);
  };
  const live = says.filter((m) => clock - m.at < SAY_MS);
  const bubbles = [...new Map(live.map((m) => [m.from, { key: m.key, from: m.from, text: phraseText(m.phrase) }])).values()];
  useEffect(() => {
    const t = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  // ?seats=9,10,11 puts the first sample people in those chairs (handy for checking one area)
  const [forced] = useState(() => (new URLSearchParams(location.search).get('seats') ?? '').split(',').filter(Boolean).map(Number));
  const people: ScenePerson[] = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => {
        const cfg: AvatarConfig = {
          ...DEFAULT_AVATAR,
          skin: SKIN_TONES[(i * 2) % SKIN_TONES.length],
          hair: HAIRS[i % HAIRS.length] as AvatarConfig['hair'],
          hairColor: HAIR_COLORS[(i * 3) % HAIR_COLORS.length],
          outfitColor: OUTFIT_COLORS[(i * 5) % OUTFIT_COLORS.length],
          outfit: (['hoodie', 'tee', 'sweater', 'cardigan', 'dress', 'overalls'] as const)[i % 6],
        };
        const id = `sample-${i}`;
        const seat = seatOf[id] ?? forced[i] ?? (i * 7) % 18;
        return { id, cfg, label: NAMES[i], isMe: i === 0, seat, activity: i === 0 ? act : ACTS[i % ACTS.length], pet: { kind: PETS[i % PETS.length] }, enteredAt: i === 0 ? since : since - 1 };
      }),
    [n, seatOf, since, act, forced],
  );
  const lighting: RoomLighting = mood;
  const phaseInfo = roomPhase({ started_at: new Date(t0).toISOString(), duration_min: 55, focus_min: 25, break_min: 5, cycles: 2 }, phase === 'break' ? t0 + 27 * 60_000 : clock);
  return (
    <div className="sl-hud fixed inset-0 bg-[#e9d3ad]">
      <StudyScene
        className="absolute inset-0"
        place={place}
        people={people}
        phase={phase}
        mood={mood}
        clock={clock}
        since={since}
        reactions={reactions}
        says={bubbles}
        choosing={choosing}
        showNames={names}
        onCamera={setCamera}
        onSeat={(s) => {
          setSeatOf((m) => ({ ...m, 'sample-0': s }));
          setChoosing(false);
        }}
      />
      {dev && (
        <div className="absolute left-1/2 top-[calc(100%-7.5rem)] z-30 flex -translate-x-1/2 flex-wrap items-center gap-1 rounded-lg bg-[#c0392b]/90 p-1 text-[11px] font-bold text-white sm:top-auto sm:bottom-[4.6rem]">
          <span className="px-1.5">DEV</span>
          <select aria-label="Study place" className="rounded bg-white/15 px-1 py-0.5" value={place} onChange={(e) => (setPlace(e.target.value), setMood(signatureMood(e.target.value)))}>
            {STUDY_PLACES.map((p) => (
              <option key={p.id} value={p.id} className="text-ink">
                {p.name}
              </option>
            ))}
          </select>
          {(['day', 'golden', 'night', 'rain'] as CafeMood[]).map((m) => (
            <button key={m} className={`rounded px-1.5 py-0.5 ${mood === m ? 'bg-white text-ink' : 'bg-white/15'}`} onClick={() => setMood(m)}>
              {m}
            </button>
          ))}
          {(['focus', 'break', 'idle'] as ScenePhase[]).map((m) => (
            <button key={m} className={`rounded px-1.5 py-0.5 ${phase === m ? 'bg-white text-ink' : 'bg-white/15'}`} onClick={() => setPhase(m)}>
              {m}
            </button>
          ))}
          <button className="rounded bg-white/15 px-1.5 py-0.5" onClick={() => setN((x) => Math.max(1, x - 1))}>
            −
          </button>
          <span className="tabular-nums">{n}</span>
          <button className="rounded bg-white/15 px-1.5 py-0.5" onClick={() => setN((x) => Math.min(18, x + 1))}>
            +
          </button>
          <button className="rounded bg-white/15 px-1.5 py-0.5" onClick={() => setReactions((r) => [...r.slice(-4), { key: Date.now(), from: 'sample-1', kind: 'heart' }])}>
            react
          </button>
          <button className="rounded bg-white/15 px-1.5 py-0.5" onClick={() => setDev(false)}>
            ×
          </button>
        </div>
      )}
      {!hud ? (
        <ShowUiButton onShow={() => setHud(true)} />
      ) : (
        <div className="pointer-events-none absolute inset-0 p-3 sm:p-4">
          <div className="flex items-start justify-between gap-2">
            <RoomInfo name="Night owls" subject="Biology" here={n} conn="live" />
            <div className="flex flex-col items-end gap-2">
              <PeopleCluster faces={people.map((p) => p.cfg)} here={n} canInvite peopleOpen={false} viewOpen={corner === 'view'} onInvite={() => undefined} onPeople={() => undefined} onView={() => setCorner((c) => (c ? null : 'view'))} />
              {corner === 'view' && (
                <HudPanel title="View" onClose={() => setCorner(null)} className="w-[min(92vw,320px)]" origin="100% 0%">
                  <ViewSettings showNames={names} setShowNames={setNames} lighting={lighting} canLight onLighting={(l) => setMood(l === 'auto' ? 'day' : l)} onRoomSettings={() => undefined} />
                </HudPanel>
              )}
            </div>
          </div>
          <div className="absolute left-1/2 top-[4.25rem] flex -translate-x-1/2 flex-col items-center gap-2 sm:top-4">
            {phase === 'idle' ? <WaitingHud here={n} canStart hostName="You" defaults={{ focus: 25, brk: 5 }} onStart={() => setPhase('focus')} /> : <TimerHud phase={phaseInfo} canControl onPause={() => undefined} onResume={() => undefined} onEnd={() => setPhase('idle')} />}
          </div>
          {camera && (
            <div className="absolute bottom-4 left-4">
              <ZoomControls onIn={() => camera.zoomBy(1.25)} onOut={() => camera.zoomBy(0.8)} onHome={camera.home} />
            </div>
          )}
          <div className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-2 sm:bottom-4">
            {panel === 'activity' && (
              <HudPanel title="While you focus" onClose={() => setPanel(null)} className="w-[min(92vw,300px)]">
                <ActivityPicker value={act} onPick={(a) => (setAct(a), setPanel(null))} />
              </HudPanel>
            )}
            {panel === 'react' && (
              <HudPanel title="Send a reaction" onClose={() => setPanel(null)} className="w-[min(92vw,300px)]">
                <ReactionPicker onPick={(k) => (setReactions((r) => [...r.slice(-4), { key: Date.now(), from: 'sample-0', kind: k }]), setPanel(null))} />
              </HudPanel>
            )}
            <Toolbar panel={panel} setPanel={setPanel} choosing={choosing} onChoose={() => setChoosing((c) => !c)} onHide={() => setHud(false)} onLeave={() => undefined} />
          </div>
          <div className="absolute bottom-[4.25rem] right-3 flex flex-col items-end gap-2 sm:bottom-4 sm:right-4">
            {chatOpen ? (
              <div className="hud-surface hud-pop pointer-events-auto flex max-h-[min(70vh,560px)] w-[min(92vw,350px)] flex-col p-2" style={{ ['--hud-origin' as string]: '100% 100%' }} role="dialog" aria-label="Room chat">
                <div className="flex items-center justify-between py-1 pl-2.5 pr-0.5">
                  <span className="hud-label">Room chat</span>
                  <HudButton label="Collapse chat" onClick={() => setChatOpen(false)} small>
                    <X />
                  </HudButton>
                </div>
                <div className="sl-scroll min-h-0 flex-1 overflow-y-auto">
                  <SayLog log={says} me="sample-0" nameOf={(u) => people.find((p) => p.id === u)?.label ?? null} />
                </div>
                <div className="mt-1 border-t border-[var(--hud-line)] px-1.5 pb-1 pt-2.5">
                  <div className="hud-label mb-2 px-0.5">Quick chat · pops over your head</div>
                  <QuickPhrases
                    onPick={(ph) => {
                      say('sample-0', ph);
                      window.setTimeout(() => say('sample-1', ph === 'hi' ? 'hi' : 'gotthis'), 1400);
                    }}
                  />
                  <p className="mt-2.5 px-0.5 text-[12px] font-semibold text-[var(--hud-muted)]">Open rooms use quick phrases to keep chat friendly. Private rooms have typed chat too.</p>
                </div>
              </div>
            ) : (
              <ChatButton open={false} unread={says.some((m) => m.from !== 'sample-0')} onToggle={() => setChatOpen(true)} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
