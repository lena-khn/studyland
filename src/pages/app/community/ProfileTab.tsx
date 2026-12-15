/** Someone's profile, shown exactly as their privacy settings allow (decided by get_profile on the server). */
import { featureOn } from '@/game/features';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import { Ban, Check, Flag, Gift, Home, MessageCircle, UserPlus, Volume2, VolumeX } from 'lucide-react';
import { friends, type ProfileView } from '@/services/social';
import { messages } from '@/services/community';
import { Avatar, Companion, DEFAULT_AVATAR, type AvatarConfig, type CompanionKind } from '@/assets/characters';
import { AchievementBadge, ACHIEVEMENTS } from '@/game/achievements';
import { Button, Confirm, EmptyState, Spinner } from '@/components/ui';
import { HouseScene } from '@/engine/HouseScene';
import type { HouseLayout } from '@/engine/types';
import { ReportDialog, type ReportTargetWithLabel } from '@/features/community/ReportDialog';
import { GiftDialog } from '@/features/community/GiftDialog';
import { EmptyArt } from '@/features/community/art';
import { Notice, Panel } from '@/features/community/bits';

export default function ProfileTab() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [p, setP] = useState<ProfileView | null | undefined>(undefined);
  const [msg, setMsg] = useState<{ text: string; tone: 'mint' | 'danger' } | null>(null);
  const [rep, setRep] = useState<ReportTargetWithLabel | null>(null);
  const [block, setBlock] = useState(false);
  const [gift, setGift] = useState(false);
  const [house, setHouse] = useState<HouseLayout | null | undefined>(undefined);
  const load = useCallback(() => friends.profile(id).then(setP).catch(() => setP(null)), [id]);
  useEffect(() => {
    setP(undefined);
    void load();
  }, [load]);

  if (p === undefined) return <Spinner label="Opening profile" />;
  if (p === null) return <EmptyState art={<EmptyArt kind="friends" />} title="Profile unavailable" body="This profile isn’t visible to you." />;

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      setMsg({ text: ok, tone: 'mint' });
      void load();
    } catch (e) {
      setMsg({ text: (e as Error).message, tone: 'danger' });
    }
  };
  const avatar = { ...DEFAULT_AVATAR, ...((p.avatar as AvatarConfig) ?? {}) };
  const pet = p.companion as { kind?: CompanionKind; accessory?: string; coat?: string; name?: string } | null;
  const self = p.relationship === 'self';

  return (
    <div className="grid gap-4 md:grid-cols-[300px_1fr]">
      <section className="sl-surface flex flex-col items-center gap-3 p-5 text-center">
        <svg viewBox="-60 -95 120 110" className="h-44 w-full" aria-hidden>
          <ellipse cx={0} cy={6} rx={50} ry={9} fill="#dfe7d9" />
          <g className="anim-breathe">
            <Avatar cfg={avatar} pose="wave" />
          </g>
          {pet?.kind && (
            <g transform="translate(32 2) scale(0.62)" className="anim-bob">
              <Companion kind={pet.kind} mood="happy" accessory={pet.accessory} coat={pet.coat} />
            </g>
          )}
        </svg>
        <div>
          <h2 className="font-display text-2xl leading-tight">{p.display_name}</h2>
          {p.username && <p className="text-sm font-bold text-muted">@{p.username}</p>}
          {pet?.name && <p className="text-xs text-muted">with {pet.name}</p>}
        </div>
        {p.bio && <p className="text-sm">{p.bio}</p>}
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        {!self && (
          <div className="flex flex-wrap justify-center gap-2">
            {p.relationship === 'friend' ? (
              <span className="flex items-center gap-1 rounded-full bg-mint px-3 py-1 text-sm font-extrabold">
                <Check size={14} /> Friends
              </span>
            ) : p.relationship === 'incoming' && p.request_id ? (
              <Button size="sm" onClick={() => run(() => friends.respond(p.request_id!, true), 'You’re now friends!')}>
                <Check size={14} /> Accept request
              </Button>
            ) : p.relationship === 'requested' ? (
              <span className="rounded-full bg-ink/[0.06] px-3 py-1 text-sm font-bold text-muted">Request sent</span>
            ) : p.can_request ? (
              <Button size="sm" onClick={() => run(() => friends.request(p.id), 'Request sent!')}>
                <UserPlus size={14} /> Add friend
              </Button>
            ) : null}
            {featureOn('messages') && p.can_message && (
              <Button size="sm" variant="secondary" onClick={() => messages.openDirect(p.id).then((c) => nav(`/app/community/messages/${c}`)).catch((e) => setMsg({ text: e.message, tone: 'danger' }))}>
                <MessageCircle size={14} /> Message
              </Button>
            )}
            {featureOn('gifting') && p.relationship === 'friend' && (
              <Button size="sm" variant="secondary" onClick={() => setGift(true)}>
                <Gift size={14} /> Gift
              </Button>
            )}
          </div>
        )}
        {!self && (
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => run(() => friends.mute(p.id, !p.muted), p.muted ? 'Unmuted.' : 'Muted. They won’t know.')} aria-pressed={p.muted}>
              {p.muted ? <Volume2 size={14} /> : <VolumeX size={14} />} {p.muted ? 'Unmute' : 'Mute'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setBlock(true)}>
              <Ban size={14} /> Block
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRep({ type: 'user', id: p.id, label: p.display_name })}>
              <Flag size={14} /> Report
            </Button>
          </div>
        )}
        {self && (
          <Link to="/app/profile">
            <Button size="sm" variant="secondary">Edit my profile</Button>
          </Link>
        )}
      </section>
      <div className="flex flex-col gap-4">
        {!p.full ? (
          <EmptyState art={<EmptyArt kind="friends" />} title="A quiet profile" body="Only friends see more." />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              <Stat label="Hours studied" value={p.study_hours ?? '—'} tint="bg-card2" />
              <Stat label="Focus this week" value={p.week_minutes != null ? `${p.week_minutes} min` : '—'} tint="bg-mint" />
              <Stat label="Joined" value={p.member_since ? format(new Date(p.member_since), 'MMM yyyy') : '—'} tint="bg-card2" />
            </div>
            {p.achievements && p.achievements.length > 0 && (
              <Panel title="Badges">
                <ul className="flex flex-wrap gap-2">
                  {p.achievements.map((a) => (
                    <li key={a} title={ACHIEVEMENTS.find((x) => x.id === a)?.title}>
                      <AchievementBadge id={a} unlocked size={52} />
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </>
        )}
        {(p.house_visible || p.showcased) && (
          <Panel title="Home">
            {house === undefined ? (
              <Button
                variant="secondary"
                onClick={() =>
                  friends
                    .visitHouse(p.id)
                    .then((h) => setHouse(h?.layout ?? null))
                    .catch(() => setHouse(null))
                }
              >
                <Home size={16} /> Visit their house
              </Button>
            ) : house ? (
              <div className="overflow-hidden rounded-card bg-gradient-to-b from-sky/70 to-mint/70 p-2">
                <HouseScene house={house} interactive={false} className="h-72 w-full" />
              </div>
            ) : (
              <p className="text-sm text-muted">{p.showcased ? 'Their house is in the Showcases tab.' : 'Not visible right now.'}</p>
            )}
          </Panel>
        )}
      </div>
      <ReportDialog target={rep} onClose={() => setRep(null)} onBlock={() => setBlock(true)} />
      <Confirm open={block} onClose={() => setBlock(false)} onConfirm={() => run(() => friends.block(p.id), 'Blocked.').then(() => nav('/app/community/friends'))} title={`Block ${p.display_name}?`} body="They can’t find you, message you, send requests, join your rooms or see your house. They aren’t told." confirmLabel="Block" danger />
      <GiftDialog friend={gift ? { id: p.id, name: p.display_name } : null} onClose={() => setGift(false)} />
    </div>
  );
}

function Stat({ label, value, tint }: { label: string; value: string | number; tint: string }) {
  return (
    <div className={`flex flex-col items-center gap-0.5 rounded-tile p-3 text-center ${tint}`}>
      <span className="font-display text-xl font-semibold">{value}</span>
      <span className="text-xs font-bold text-muted">{label}</span>
    </div>
  );
}
