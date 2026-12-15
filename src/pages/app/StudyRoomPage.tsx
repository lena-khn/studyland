/**
 * A live study room: the illustrated café is the whole screen and everything
 * else floats over it.
 *
 * Everyone sees the same room, the same chairs and the same timer. Chairs are
 * reserved on the server (claim_seat), the timer is derived from the server's
 * session timestamps (start, pause, resume, end), and presence mirrors who is
 * here and what they're studying. Each client sends a heartbeat every 30 s; the
 * server credits only continuous presence during focus, so Study Points can't
 * be claimed by the client. Leaving, resting or taking breaks never costs anything.
 */
import { rememberNext } from '@/lib/returnTo';
import { isPlusPlace } from '@/features/studyroom/themes';
import { featureOn } from '@/game/features';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Copy, Flag, Gift, Link2, ShieldOff, UserMinus, X } from 'lucide-react';
import { friends, rooms, type FriendEntry, type RoomAccess, type RoomLighting, type StudyRoom } from '@/services/social';
import { CloudGate } from '@/features/social/CloudGate';
import { Button, Card, Checkbox, EmptyState, Modal, Select, Spinner } from '@/components/ui';
import { SceneLoader } from '@/features/loading';
import { Confetti } from '@/components/illustrations';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { useSound } from '@/stores/sound';
import { mixer } from '@/lib/audio';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/brand';
import { ChatPanel } from '@/features/community/ChatPanel';
import { phraseText } from '@/features/studyroom/quickchat';
import { EmptyArt } from '@/features/community/art';
import { AvatarWithStatus, Notice } from '@/features/community/bits';
import { GiftDialog } from '@/features/community/GiftDialog';
import { ReportDialog, type ReportTargetWithLabel } from '@/features/community/ReportDialog';
import { SoundMixer } from '@/features/sound/SoundMixer';
import { DEFAULT_AVATAR, type AvatarConfig, type CompanionKind } from '@/assets/characters';
import { StudyScene, type ScenePerson, type ScenePhase } from '@/features/studyroom/StudyScene';
import type { CafeMood } from '@/features/studyroom/cafe/CafeArt';
import { placeMood } from '@/features/studyroom/themes';
import { useStudyRoom } from '@/features/studyroom/useStudyRoom';
import { AMBIENCES, RoomForm } from '@/features/studyroom/RoomForm';
import { ActivityPicker, ChatButton, HudButton, HudNotice, HudPanel, PeopleCluster, QuickPhrases, ReactionPicker, SayLog, RoomInfo, ShowUiButton, TimerHud, Toolbar, ViewSettings, WaitingHud, ZoomControls, type ToolPanel } from '@/features/studyroom/RoomHud';
import { CAFE_SEATS } from '@/features/studyroom/cafe/layout';
import type { CameraApi } from '@/features/studyroom/cafe/camera';

export default function StudyRoomPage() {
  return (
    <CloudGate feature="Study rooms">
      <Room />
    </CloudGate>
  );
}

export function moodFor(env: string, d = new Date(), lighting: RoomLighting = 'auto'): CafeMood {
  return placeMood(env, d, lighting);
}

const petOf = (c: unknown): { kind: CompanionKind; accessory?: string; coat?: string } | null => {
  const p = c as { kind?: CompanionKind; accessory?: string; coat?: string } | null;
  return p?.kind ? { kind: p.kind, accessory: p.accessory, coat: typeof p.coat === "string" ? p.coat.slice(0, 20) : undefined } : null;
};

const NAMES_KEY = 'sl-cafe-names';
type Corner = 'people' | 'view' | null;

function Room() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const r = useStudyRoom(id);
  const myAvatar = useGame((s) => s.avatar);
  const myPet = useGame((s) => s.companion);
  const [panel, setPanel] = useState<ToolPanel>(null);
  const [corner, setCorner] = useState<Corner>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [hidden, setHidden] = useState(false);
  // arriving from Together → "Start a session": the Invite dialog is the next step
  const [params, setParams] = useSearchParams();
  const [invite, setInviteState] = useState(() => params.get('invite') === '1');
  const setInvite = (v: boolean) => {
    setInviteState(v);
    if (!v && params.has('invite')) setParams({}, { replace: true });
  };
  const [settings, setSettings] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const [unread, setUnread] = useState(false);
  // stable across renders so the chat panel never restarts its connection
  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;
  const onChatActivity = useCallback(() => {
    if (!chatOpenRef.current) setUnread(true);
  }, []);
  const [gift, setGift] = useState<{ id: string; name: string } | null>(null);
  const [report, setReport] = useState<ReportTargetWithLabel | null>(null);
  const [mood, setMood] = useState<CafeMood>('day');
  const [showNames, setShowNamesState] = useState(() => localStorage.getItem(NAMES_KEY) === '1');
  const [camera, setCamera] = useState<CameraApi | null>(null);
  const setShowNames = (v: boolean) => {
    setShowNamesState(v);
    localStorage.setItem(NAMES_KEY, v ? '1' : '0');
  };

  const room = r.room;
  useEffect(() => {
    if (!room) return;
    const upd = () => setMood(moodFor(room.environment, new Date(), room.lighting ?? 'auto'));
    upd();
    const t = window.setInterval(upd, 60_000);
    return () => window.clearInterval(t);
  }, [room]);

  // group chat for private rooms with chat on
  useEffect(() => {
    if (room && !room.is_public && room.chat_enabled) rooms.openChat(room.id).then(setChatId).catch(() => setChatId(null));
    else setChatId(null);
  }, [room]);

  // someone else's quick phrase while the chat is closed → dot on the chat button
  const lastSay = r.sayLog[r.sayLog.length - 1];
  useEffect(() => {
    if (lastSay && lastSay.from !== r.me && !chatOpen) setUnread(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastSay?.key]);

  // H toggles the interface; Escape closes the topmost thing; + / − / 0 move the camera
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (e.key === 'h' || e.key === 'H') setHidden((h) => !h);
      if (e.key === '+' || e.key === '=') camera?.zoomBy(1.25);
      if (e.key === '-' || e.key === '_') camera?.zoomBy(0.8);
      if (e.key === '0') camera?.home();
      if (e.key === 'Escape') {
        setPanel(null);
        setCorner(null);
        setChoosing(false);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [camera]);

  const scenePhase: ScenePhase = r.phase && r.phase.phase !== 'done' && !r.phase.paused ? r.phase.phase : 'idle';

  const scenePeople: ScenePerson[] = useMemo(
    () =>
      r.present.map(({ id: uid, person, live, seat }) => {
        const isMe = uid === r.me;
        return {
          id: uid,
          cfg: { ...DEFAULT_AVATAR, ...((isMe ? myAvatar : (person?.avatar as AvatarConfig)) ?? {}) },
          label: person?.display_name ?? 'You',
          isMe,
          seat,
          activity: isMe ? r.activity : (live?.activity ?? 'write'),
          pet: isMe ? (myPet?.kind ? { kind: myPet.kind, accessory: myPet.accessory, coat: myPet.coat } : null) : petOf(person?.companion),
          enteredAt: isMe ? r.enteredAt : live?.entered_at,
        };
      }),
    [r.present, r.me, r.activity, r.enteredAt, myAvatar, myPet],
  );

  const onSeat = useCallback(
    (seat: number) => {
      r.actions.sit(seat);
      setChoosing(false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [r.actions.sit],
  );

  const leave = async () => {
    if (await r.actions.leave()) nav('/app/community');
  };

  if (room === undefined) return <SceneLoader kind="room" label="Opening the study room" />;
  if (room === null)
    return (
      <EmptyState
        art={<EmptyArt kind="bench" />}
        title="Room unavailable"
        body={r.err ?? 'This room doesn’t exist or you’re not a member.'}
        action={
          <Link to="/app/community">
            <Button>Back to the lobby</Button>
          </Link>
        }
      />
    );

  const here = scenePeople.length;
  const host = r.people.find((p) => p.role === 'owner');
  // every place is the full-screen room now
  const cafe = true;
  const isPrivate = !room.is_public;
  const says = r.says.map((m) => ({ key: m.key, from: m.from, text: phraseText(m.phrase) }));
  // me first, then whoever is here
  const faces = [...scenePeople].sort((a, b) => Number(b.isMe) - Number(a.isMe)).map((p) => p.cfg);
  const openCorner = (c: Corner) => {
    setCorner((x) => (x === c ? null : c));
    setPanel(null);
  };

  return (
    <div className="sl-hud fixed inset-0 z-[45] overflow-hidden bg-[#e9d3ad]">
      {/* the room itself is the interface */}
      <StudyScene
        className="absolute inset-0"
        place={room.environment}
        people={scenePeople}
        phase={scenePhase}
        mood={mood}
        clock={r.serverNow}
        since={r.enteredAt}
        reactions={r.reactions}
        says={says}
        choosing={choosing}
        onSeat={onSeat}
        showNames={showNames}
        onCamera={setCamera}
      />

      {hidden ? (
        <ShowUiButton onShow={() => setHidden(false)} />
      ) : (
        <div className="pointer-events-none absolute inset-0 p-3 sm:p-4">
          {/* top row: room · people (the timer sits between them) */}
          <div className="flex items-start justify-between gap-2">
            <RoomInfo name={room.name} subject={room.subject} here={here} conn={r.conn} />
            <div className="relative flex flex-col items-end gap-2">
              <PeopleCluster
                faces={faces}
                here={here}
                canInvite={isPrivate}
                peopleOpen={corner === 'people'}
                viewOpen={corner === 'view'}
                onInvite={() => setInvite(true)}
                onPeople={() => openCorner('people')}
                onView={() => openCorner('view')}
              />
              {corner === 'people' && (
                <div className="w-[min(92vw,320px)]">
                  <PeopleList r={r} room={room} onGift={setGift} onReport={setReport} onClose={() => setCorner(null)} />
                </div>
              )}
              {corner === 'view' && (
                <HudPanel title="View" onClose={() => setCorner(null)} className="w-[min(92vw,320px)]" origin="100% 0%">
                  <ViewSettings
                    showNames={showNames}
                    setShowNames={setShowNames}
                    lighting={cafe ? (room.lighting ?? 'auto') : undefined}
                    canLight={r.isHost && isPrivate}
                    onLighting={(l) =>
                      rooms
                        .setLighting(room.id, l)
                        .then(() => (r.actions.ping('room'), r.actions.reload()))
                        .catch(() => undefined)
                    }
                    onRoomSettings={r.isHost && isPrivate ? () => (setCorner(null), setSettings(true)) : undefined}
                  />
                </HudPanel>
              )}
            </div>
          </div>

          {/* top centre: the shared timer, with hints and errors beneath */}
          <div className="absolute left-1/2 top-[4.25rem] flex -translate-x-1/2 flex-col items-center gap-2 sm:top-4">
            {r.phase && r.running ? (
              <TimerHud phase={r.phase} canControl={r.canControl} onPause={r.actions.pause} onResume={r.actions.resume} onEnd={r.actions.end} />
            ) : (
              <WaitingHud plusPlace={isPlusPlace(room.environment)} here={here} canStart={r.isHost} hostName={host?.display_name ?? null} defaults={{ focus: room.focus_min ?? 25, brk: room.break_min ?? 5 }} onStart={r.actions.start} />
            )}
            {choosing && <HudNotice>Pick a glowing chair · Esc to cancel</HudNotice>}
            {r.err && (
              <HudNotice tone="danger" onClick={r.actions.clearError}>
                {r.err}
              </HudNotice>
            )}
          </div>

          {/* bottom left: camera */}
          {cafe && camera && (
            <div className="absolute bottom-4 left-4">
              <ZoomControls onIn={() => camera.zoomBy(1.25)} onOut={() => camera.zoomBy(0.8)} onHome={camera.home} />
            </div>
          )}

          {/* bottom centre: tools, their panels open upward */}
          <div className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-2 sm:bottom-4">
            {panel === 'activity' && (
              <HudPanel title="While you focus" onClose={() => setPanel(null)} className="w-[min(92vw,300px)]">
                <ActivityPicker
                  value={r.activity}
                  onPick={(a) => {
                    r.actions.setActivity(a);
                    setPanel(null);
                  }}
                />
              </HudPanel>
            )}
            {panel === 'react' && (
              <HudPanel title="Send a reaction" onClose={() => setPanel(null)} className="w-[min(92vw,300px)]">
                <ReactionPicker
                  onPick={(k) => {
                    r.actions.react(k);
                    setPanel(null);
                  }}
                />
              </HudPanel>
            )}
            {panel === 'sound' && (
              <HudPanel title="Your sounds · only you hear these" onClose={() => setPanel(null)} className="dark max-h-[60vh] w-[min(92vw,340px)] overflow-y-auto">
                <div className="px-1.5 pb-1.5">
                  <AmbiencePresets suggested={room.ambience} />
                  <SoundMixer compact />
                </div>
              </HudPanel>
            )}
            <Toolbar
              panel={panel}
              setPanel={(p) => {
                setPanel(p);
                setCorner(null);
              }}
              choosing={choosing}
              onChoose={() => setChoosing((c) => !c)}
              onHide={() => setHidden(true)}
              onLeave={leave}
            />
          </div>

          {/* bottom right: room chat. Every room has quick phrases; private rooms with chat on also have typed chat. */}
          <div className="absolute bottom-[4.25rem] right-3 flex flex-col items-end gap-2 sm:bottom-4 sm:right-4">
            <div className={cn('hud-surface hud-pop pointer-events-auto flex max-h-[min(70vh,560px)] w-[min(92vw,350px)] flex-col p-2', chatOpen ? 'flex' : 'hidden')} style={{ ['--hud-origin' as string]: '100% 100%' }} role="dialog" aria-label="Room chat">
              <div className="flex items-center justify-between py-1 pl-2.5 pr-0.5">
                <span className="hud-label">Room chat</span>
                <HudButton label="Collapse chat" onClick={() => setChatOpen(false)} small>
                  <X />
                </HudButton>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto sl-scroll">
                {chatId ? (
                  <ChatPanel
                    compact
                    conversationId={chatId}
                    people={Object.fromEntries(r.people.map((p) => [p.user_id, { name: p.display_name }]))}
                    placeholder={scenePhase === 'focus' ? 'Quiet focus time. Save it for the break?' : 'Say something kind'}
                    emptyHint="Chat stays in this room."
                    onActivity={onChatActivity}
                  />
                ) : (
                  <SayLog log={r.sayLog} me={r.me} nameOf={(u) => r.people.find((p) => p.user_id === u)?.display_name ?? null} />
                )}
              </div>
              <div className="mt-1 border-t border-[var(--hud-line)] px-1.5 pb-1 pt-2.5">
                <div className="hud-label mb-2 px-0.5">Quick chat · pops over your head</div>
                <QuickPhrases onPick={(ph) => r.actions.say(ph)} />
                {!chatId && <p className="mt-2.5 px-0.5 text-[12px] font-semibold text-[var(--hud-muted)]">{isPrivate ? 'Typed chat is off in this room.' : 'Open rooms use quick phrases to keep chat friendly. Private rooms have typed chat too.'}</p>}
              </div>
            </div>
            {!chatOpen && (
              <ChatButton
                open={chatOpen}
                unread={unread}
                onToggle={() => {
                  setChatOpen(true);
                  setUnread(false);
                }}
              />
            )}
          </div>
        </div>
      )}

      {isPrivate && <InviteDialog open={invite} onClose={() => setInvite(false)} roomId={id} isHost={r.isHost} memberIds={r.people.map((p) => p.user_id)} />}
      {r.isHost && isPrivate && <RoomSettings open={settings} onClose={() => setSettings(false)} room={room} onSaved={() => (r.actions.ping('room'), r.actions.reload())} />}
      <GiftDialog friend={gift} onClose={() => setGift(null)} />
      <ReportDialog target={report} onClose={() => setReport(null)} onBlock={() => report?.userId && friends.block(report.userId).then(() => r.actions.reload())} />
      <SessionComplete r={r} onLeave={() => nav('/app/community')} />
    </div>
  );
}

type RoomState = ReturnType<typeof useStudyRoom>;

function PeopleList({ r, room, onGift, onReport, onClose }: { r: RoomState; room: StudyRoom; onGift: (f: { id: string; name: string }) => void; onReport: (t: ReportTargetWithLabel) => void; onClose: () => void }) {
  const hereIds = new Set(r.present.map((p) => p.id));
  const iconBtn = 'grid h-8 w-8 place-items-center rounded-lg text-[var(--hud-muted)] transition hover:bg-[var(--hud-press)] hover:text-[var(--hud-ink)]';
  return (
    <HudPanel title="In this room" onClose={onClose} origin="100% 0%">
      <ul className="flex max-h-[50vh] flex-col gap-0.5 overflow-y-auto">
        {r.people.map((p) => {
          const here = hereIds.has(p.user_id);
          const seat = r.present.find((x) => x.id === p.user_id)?.seat;
          const me = p.user_id === r.me;
          return (
            <li key={p.user_id} className={cn('flex items-center gap-2.5 rounded-[var(--hud-r-sm)] px-2 py-1.5', !here && 'opacity-50')}>
              <AvatarWithStatus cfg={p.avatar} status={here ? (r.phase?.phase === 'focus' && !r.phase.paused ? 'focusing' : r.phase?.phase === 'break' ? 'break' : 'available') : null} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-bold">
                  {me ? 'You' : p.display_name}
                  {p.role === 'owner' && <span className="ml-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--hud-faint)]">host</span>}
                </span>
                <span className="block text-[12px] font-semibold text-[var(--hud-muted)]">{here ? (seat != null ? (CAFE_SEATS[seat]?.label ?? `Chair ${seat + 1}`) : 'Finding a seat') : 'Away'}</span>
              </span>
              {!me && (
                <span className="flex items-center">
                  {featureOn('gifting') && !room.is_public && (
                    <button className={iconBtn} aria-label={`Send ${p.display_name} a gift`} title="Send a gift" onClick={() => onGift({ id: p.user_id, name: p.display_name })}>
                      <Gift size={15} strokeWidth={1.75} />
                    </button>
                  )}
                  <button className={iconBtn} aria-label={`Report or block ${p.display_name}`} title="Report or block" onClick={() => onReport({ type: 'user', id: p.user_id, userId: p.user_id, label: p.display_name })}>
                    <Flag size={15} strokeWidth={1.75} />
                  </button>
                  {r.isHost && !room.is_public && (
                    <button className={cn(iconBtn, 'hover:text-[var(--hud-danger)]')} aria-label={`Remove ${p.display_name} from the room`} title="Remove from room" onClick={() => r.actions.remove(p.user_id)}>
                      <UserMinus size={15} strokeWidth={1.75} />
                    </button>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="flex items-center gap-1.5 px-2.5 pb-1 pt-2 text-[12px] font-semibold text-[var(--hud-faint)]">
        <ShieldOff size={13} strokeWidth={1.75} /> Blocked people never see you here, and you never see them.
      </p>
    </HudPanel>
  );
}

function AmbiencePresets({ suggested }: { suggested?: string }) {
  const s = useSound();
  const apply = (mix: Record<string, number>) => {
    const volumes = Object.fromEntries(Object.keys({ ...s.volumes, ...mix }).map((k) => [k, mix[k] ?? 0]));
    useSound.setState({ volumes, playing: Object.keys(mix).length > 0 });
    mixer.apply(volumes, s.master, s.muted || Object.keys(mix).length === 0);
  };
  return (
    <div className="mb-3 flex flex-wrap gap-1">
      {AMBIENCES.map((a) => (
        <button key={a.id} type="button" onClick={() => apply(a.mix)} className={cn('h-8 rounded-lg px-2.5 text-[12px] font-bold transition', a.id === suggested ? 'bg-[var(--hud-sel)] text-[var(--hud-on-sel)] shadow-[inset_0_-2px_0_var(--sl-accent-edge)]' : 'bg-[var(--hud-hover)] text-[var(--hud-ink)] hover:bg-[var(--hud-press)]')}>
          {a.label}
          {a.id === suggested && <span className="ml-1 text-[10px] opacity-70">room pick</span>}
        </button>
      ))}
    </div>
  );
}

function SessionComplete({ r, onLeave }: { r: RoomState; onLeave: () => void }) {
  const s = r.summary;
  const [focus, brk] = [r.room?.focus_min ?? 25, r.room?.break_min ?? 5];
  return (
    <Modal
      open={!!s}
      onClose={() => {
        r.actions.dismissSummary();
        if (s?.left) onLeave();
      }}
      title="Session complete"
      hero
    >
      {s && (
        <div className="relative flex flex-col items-center gap-3 text-center">
          <Confetti />
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-muted">Studied together</p>
          <p className="font-display text-4xl">{s.minutes} min</p>
          {s.points > 0 ? (
            <p className="rounded-full bg-[#ffe9a8] px-3 py-1 text-sm font-extrabold">+{s.points} Study Points</p>
          ) : (
            <p className="max-w-xs text-sm text-muted">Points come after 10 verified minutes with someone else studying too. Resting never costs anything.</p>
          )}
          {r.reactionCount > 0 && <p className="text-sm font-bold text-muted">{r.reactionCount} kind reactions shared</p>}
          {s.rows.length > 0 && (
            <ul className="flex w-full flex-col gap-1.5">
              {s.rows.map((row) => (
                <li key={row.user_id} className={cn('flex items-center gap-2 rounded-2xl px-3 py-1.5', row.is_me ? 'bg-[#cfe7d6]' : 'bg-ink/[.05]')}>
                  <AvatarWithStatus cfg={row.avatar} size={30} />
                  <span className="flex-1 text-left font-bold">{row.is_me ? 'You' : row.display_name}</span>
                  <span className="text-sm font-extrabold tabular-nums">{row.minutes} min</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-1 flex w-full flex-wrap justify-center gap-2">
            {!s.left && (
              <Button variant="secondary" onClick={r.actions.dismissSummary}>
                Take a break
              </Button>
            )}
            {!s.left && r.isHost && (
              <Button
                onClick={() => {
                  r.actions.dismissSummary();
                  void r.actions.start(focus, brk, 1);
                }}
              >
                Another session
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={async () => {
                r.actions.dismissSummary();
                if (s.left || (await r.actions.leave())) onLeave();
              }}
            >
              Leave
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function RoomSettings({ open, onClose, room, onSaved }: { open: boolean; onClose: () => void; room: StudyRoom; onSaved: () => void }) {
  const [name, setName] = useState(room.name);
  const [subject, setSubject] = useState(room.subject ?? '');
  const [env, setEnv] = useState(room.environment);
  const [access, setAccess] = useState<RoomAccess>(room.access ?? 'invite');
  const [capacity, setCapacity] = useState(room.max_members ?? 8);
  const [ambience, setAmbience] = useState(room.ambience ?? 'cafe');
  const [focus, setFocus] = useState(room.focus_min ?? 25);
  const [brk, setBrk] = useState(room.break_min ?? 5);
  const [chat, setChat] = useState(room.chat_enabled ?? true);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Modal open={open} onClose={onClose} title="Room settings" wide>
      <RoomForm {...{ name, setName, subject, setSubject, env, setEnv, access, setAccess, capacity, setCapacity, ambience, setAmbience, focus, setFocus, brk, setBrk }} />
      <Checkbox checked={chat} onChange={setChat} label="Room chat on" className="mt-3 font-bold" />
      {err && <Notice tone="danger">{err}</Notice>}
      <Button
        className="mt-3 w-full"
        onClick={async () => {
          try {
            await rooms.update(room.id, { name: name.trim() || room.name, environment: env, subject, access, capacity, ambience, focus, break: brk, chat });
            onSaved();
            onClose();
          } catch (e) {
            setErr((e as Error).message);
          }
        }}
      >
        Save
      </Button>
    </Modal>
  );
}

function InviteDialog({ open, onClose, roomId, isHost, memberIds }: { open: boolean; onClose: () => void; roomId: string; isHost: boolean; memberIds: string[] }) {
  const [list, setList] = useState<FriendEntry[] | null>(null);
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const [hours, setHours] = useState(72);
  const [uses, setUses] = useState(5);
  const [link, setLink] = useState<string | null>(null);
  const [links, setLinks] = useState<Awaited<ReturnType<typeof rooms.invites>>>([]);
  const [err, setErr] = useState<string | null>(null);
  const refresh = useCallback(() => rooms.invites(roomId).then(setLinks).catch(() => undefined), [roomId]);
  useEffect(() => {
    if (!open) return;
    friends.list().then(setList).catch(() => setList([]));
    if (isHost) void refresh();
  }, [open, isHost, refresh]);
  const candidates = list?.filter((f) => !memberIds.includes(f.id)) ?? [];
  return (
    <Modal open={open} onClose={onClose} title="Invite friends">
      <div className="flex flex-col gap-4">
        <section>
          <h3 className="mb-1.5 font-display text-lg">Friends</h3>
          {list === null ? (
            <Spinner label="Loading friends" />
          ) : candidates.length === 0 ? (
            <p className="text-sm text-muted">All your friends are already here.</p>
          ) : (
            <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto">
              {candidates.map((f) => (
                <li key={f.id} className="flex items-center gap-2 rounded-control p-1.5">
                  <AvatarWithStatus cfg={f.avatar} status={f.status} size={32} />
                  <span className="flex-1 font-bold">{f.display_name}</span>
                  <Button
                    size="sm"
                    variant={sent[f.id] ? 'leaf' : 'secondary'}
                    disabled={sent[f.id]}
                    onClick={() =>
                      rooms
                        .inviteFriend(roomId, f.id)
                        .then(() => setSent((s) => ({ ...s, [f.id]: true })))
                        .catch((e) => setErr(e.message))
                    }
                  >
                    {sent[f.id] ? 'Invited' : 'Invite'}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
        {isHost && (
          <section className="flex flex-col gap-2">
            <h3 className="font-display text-lg">Invite link</h3>
            <div className="grid grid-cols-2 gap-2 text-sm font-bold">
              <Select value={hours} onChange={(e) => setHours(Number(e.target.value))} aria-label="Expires after">
                <option value={24}>1 day</option>
                <option value={72}>3 days</option>
                <option value={168}>7 days</option>
              </Select>
              <Select value={uses} onChange={(e) => setUses(Number(e.target.value))} aria-label="Max uses">
                {[1, 3, 5, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} use{n > 1 ? 's' : ''}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  const token = await rooms.invite(roomId, hours, uses);
                  setLink(`${location.origin}/join/${token}`);
                  void refresh();
                } catch (e) {
                  setErr((e as Error).message);
                }
              }}
            >
              <Link2 size={15} /> Create link
            </Button>
            {link && (
              <div className="flex items-center gap-2 rounded-2xl bg-ink/5 p-2">
                <input readOnly value={link} className="min-w-0 flex-1 bg-transparent px-2 text-sm" aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
                <Button size="sm" variant="soft" onClick={() => navigator.clipboard?.writeText(link)}>
                  <Copy size={14} /> Copy
                </Button>
              </div>
            )}
            {links.length > 0 && (
              <ul className="flex flex-col gap-1 text-xs">
                {links.map((i) => {
                  const expired = new Date(i.expires_at).getTime() < Date.now();
                  return (
                    <li key={i.id} className="flex items-center justify-between gap-2 rounded-xl bg-ink/5 px-3 py-1.5">
                      <span>
                        {i.uses}/{i.max_uses} used · {i.revoked ? 'revoked' : expired ? 'expired' : `until ${new Date(i.expires_at).toLocaleDateString()}`}
                      </span>
                      {!i.revoked && !expired && (
                        <button className="font-bold text-danger" onClick={() => rooms.revoke(i.id).then(refresh)}>
                          Revoke
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="text-xs text-muted">Links are single-purpose, expire, and only work for your age group. Only share them with people you know.</p>
          </section>
        )}
        {err && <Notice tone="danger">{err}</Notice>}
      </div>
    </Modal>
  );
}

export function JoinInvite() {
  const { token = '' } = useParams();
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);
  const onboarded = useGame((s) => s.profile.onboarded);
  const nav = useNavigate();
  const [state, setState] = useState<'idle' | 'joining' | 'error'>('idle');
  const [msg, setMsg] = useState('');
  const age = useAuth((s) => s.serverAge);
  const valid = /^[A-Za-z0-9_-]{20,80}$/.test(token);
  useEffect(() => {
    // rooms are kept to one age group, so the server has to know it first: wait for it, and for anyone
    // who hasn't finished setting up, do that and come straight back to this link
    if (!user || !valid || state !== 'idle' || age === undefined) return;
    if (age === null) {
      if (!onboarded) {
        rememberNext(`/join/${token}`);
        nav('/onboarding', { replace: true });
      }
      return; // AgeGate is asking
    }
    setState('joining');
    rooms
      .join(token)
      .then((roomId) => {
        if (!onboarded) rememberNext(`/app/study/${roomId}`);
        nav(onboarded ? `/app/study/${roomId}` : '/onboarding', { replace: true });
      })
      .catch((e) => {
        setMsg(e.message);
        setState('error');
      });
  }, [user, token, valid, state, nav, onboarded, age]);
  return (
    <div className="sl-paper grid min-h-dvh place-items-center p-6">
      <Card className="max-w-md text-center">
        <Logo className="mb-4 justify-center" />
        <CloudGate feature="Study room invitations">
          {!valid ? (
            <>
              <h1 className="mb-2 text-2xl">Invalid invitation</h1>
              <p className="text-muted">This link looks incomplete. Ask your friend to send it again.</p>
            </>
          ) : state === 'error' ? (
            <>
              <h1 className="mb-2 text-2xl">{/expired/i.test(msg) ? 'Invitation expired' : 'Invitation unavailable'}</h1>
              <p className="text-muted">{msg}</p>
              <Link to="/app/community">
                <Button className="mt-4">Go to the lobby</Button>
              </Link>
            </>
          ) : (
            <SceneLoader kind="room" compact delay={0} label={ready ? 'Joining the study room' : 'Checking your account'} />
          )}
        </CloudGate>
      </Card>
    </div>
  );
}
