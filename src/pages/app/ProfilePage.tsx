import { useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowRight, Lock, Pencil } from 'lucide-react';
import { useGame } from '@/stores/game';
import { useTimer } from '@/stores/timer';
import { useSettings } from '@/stores/settings';
import { Avatar, Companion } from '@/assets/characters';
import { HouseScene } from '@/engine/HouseScene';
import { ACHIEVEMENTS, AchievementBadge } from '@/game/achievements';
import { houseStats } from '@/engine/layout';
import { ItemThumb } from '@/assets/registry';
import { getItem } from '@/engine/catalog';
import { Button, Card, Input, Modal, SectionTitle, Textarea, Pill } from '@/components/ui';
import { NavIcon, type NavIconName } from '@/components/illustrations';
import { formatStudyTime } from '@/game/config';
import { formatMinutes } from '@/lib/utils';
import { cleanText } from '@/lib/sanitize';
import { cloud } from '@/services/cloud';

function SectionIcon({ name, tint }: { name: NavIconName; tint: string }) {
  return (
    <span className={`grid h-9 w-9 place-items-center rounded-xl ${tint}`}>
      <NavIcon name={name} size={26} />
    </span>
  );
}

function MoreLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="group inline-flex items-center gap-1 rounded-xl px-2 py-1 text-sm font-extrabold text-leaf hover:bg-mint/60">
      {children} <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

export default function ProfilePage() {
  const profile = useGame((s) => s.profile);
  const avatar = useGame((s) => s.avatar);
  const companion = useGame((s) => s.companion);
  const house = useGame((s) => s.house);
  const studyMin = useGame((s) => s.wallet.studyMin);
  const achievements = useGame((s) => s.achievements);
  const update = useGame((s) => s.updateProfile);
  const history = useTimer((s) => s.history);
  const privacy = useSettings((s) => s.privacy);
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState({ displayName: profile.displayName, bio: profile.bio });
  const focus = history.filter((h) => h.kind === 'focus');
  const totalMin = focus.reduce((a, h) => a + h.durationMs / 60000, 0);
  const st = houseStats(house);
  const favIds = profile.favoriteItems.length ? profile.favoriteItems : Array.from(new Set(house.objects.map((o) => o.item))).slice(0, 6);

  const milestones: Array<{ k: string; v: string | number; icon: NavIconName; tint: string }> = [
    { k: 'Focus sessions', v: focus.length, icon: 'focus', tint: 'bg-butter' },
    { k: 'Focus time', v: formatMinutes(totalMin), icon: 'stats', tint: 'bg-sky' },
    { k: 'Achievements', v: `${Object.keys(achievements).length}/${ACHIEVEMENTS.length}`, icon: 'achievements', tint: 'bg-butter' },
    { k: 'Breaks taken', v: history.filter((h) => h.kind === 'break').length, icon: 'companion', tint: 'bg-mint' },
  ];

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      {/* Hero: avatar on a little hill, companion keeping them company */}
      <Card className="relative overflow-hidden p-6 md:p-7">
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-[70%] rounded-[50%] bg-mint/70" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="grid h-32 w-32 shrink-0 place-items-center rounded-full bg-peach shadow-[inset_0_-6px_0_rgba(57,71,62,.06)] ring-4 ring-white">
            <svg viewBox="-23 -61 46 64" width={104} height={160} aria-hidden className="anim-breathe">
              <Avatar cfg={avatar} />
            </svg>
          </div>
          <div className="min-w-0 flex-1 break-words max-sm:order-1 max-sm:basis-full">
            <h1 className="text-3xl md:text-[2.25rem]">{profile.displayName || 'Friend'}</h1>
            {profile.username && <p className="font-bold text-muted">@{profile.username}</p>}
            <p className="mt-2 max-w-prose text-lead">{profile.bio || <span className="text-muted">No bio yet — add a little hello whenever you like.</span>}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Pill tone="lav" className="px-3 py-1 text-sm">
                {formatStudyTime(studyMin)} studied
              </Pill>
              <Pill className="px-3 py-1 text-sm">Joined {format(profile.createdAt, 'MMMM yyyy')}</Pill>
              <Pill tone="neutral" className="px-3 py-1 text-sm">
                <Lock size={12} /> Profile: {privacy.profileVisibility === 'private' ? 'only you' : 'friends'}
              </Pill>
            </div>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-card bg-bg2 px-4 pb-2 pt-3">
            <svg viewBox="-24 -36 48 40" width={96} height={80} aria-hidden className="anim-bob">
              <Companion kind={companion.kind} mood="happy" accessory={companion.accessory} coat={companion.coat} />
            </svg>
            <span className="font-display font-semibold">{companion.name}</span>
          </div>
          <Button variant="secondary" className="max-sm:order-2" onClick={() => setEdit(true)}>
            <Pencil size={16} /> Edit profile
          </Button>
        </div>
      </Card>

      <div className="grid gap-5 md:grid-cols-[1.3fr_1fr]">
        <Card>
          <SectionTitle icon={<SectionIcon name="home" tint="bg-mint" />} action={<MoreLink to="/app">Go home</MoreLink>}>
            My house
          </SectionTitle>
          <div className="overflow-hidden rounded-card bg-gradient-to-b from-sky/60 to-mint/60 p-2">
            <HouseScene house={house} view="exterior" interactive={false} className="h-64 w-full" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Pill tone="sage">{st.indoorTiles} tiles</Pill>
            <Pill tone="sage">
              {st.storeys} {st.storeys === 1 ? 'storey' : 'storeys'}
            </Pill>
            <Pill tone="sage">{st.furniture} cozy things</Pill>
            <Pill tone="sage">House score {st.score}</Pill>
          </div>
        </Card>
        <Card>
          <SectionTitle icon={<SectionIcon name="stats" tint="bg-sky" />}>Milestones (private)</SectionTitle>
          <dl className="grid grid-cols-2 gap-3">
            {milestones.map((m) => (
              <div key={m.k} className="group rounded-tile bg-bg2 p-3 transition-transform hover:-translate-y-0.5">
                <span className={`mb-1.5 grid h-8 w-8 place-items-center rounded-lg ${m.tint} transition-transform group-hover:-rotate-6`}>
                  <NavIcon name={m.icon} size={22} />
                </span>
                <dt className="text-sm font-bold text-muted">{m.k}</dt>
                <dd className="font-display text-2xl font-semibold">{m.v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-muted">Study statistics are never shown to other people unless you explicitly opt in to sharing.</p>
        </Card>
      </div>

      <Card>
        <SectionTitle icon={<SectionIcon name="achievements" tint="bg-butter" />} action={<MoreLink to="/app/achievements">All</MoreLink>}>
          Achievements
        </SectionTitle>
        <div className="flex flex-wrap gap-2">
          {ACHIEVEMENTS.map((a) => (
            <div key={a.id} title={a.title} className="transition-transform hover:-translate-y-1 hover:rotate-3">
              <AchievementBadge id={a.id} unlocked={!!achievements[a.id]} size={56} />
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle icon={<SectionIcon name="inventory" tint="bg-peach" />}>Favorite decorations</SectionTitle>
        {favIds.length === 0 ? (
          <p className="rounded-tile bg-bg2 p-4 text-muted">Place some furniture and your favorites will show up here.</p>
        ) : (
          <ul className="flex flex-wrap gap-3">
            {favIds.map((id) => (
              <li key={id} className="flex w-28 flex-col items-center gap-1 rounded-tile bg-peach/40 p-3 text-center text-sm font-bold transition-transform hover:-translate-y-1 hover:-rotate-2">
                <ItemThumb itemId={id} size={72} />
                {getItem(id)?.name}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal
        open={edit}
        onClose={() => setEdit(false)}
        title="Edit profile"
        footer={
          <Button
            onClick={() => {
              const patch = { displayName: cleanText(draft.displayName, 30) || profile.displayName, bio: cleanText(draft.bio, 200) };
              update(patch);
              cloud.saveProfile({ display_name: patch.displayName, bio: patch.bio });
              setEdit(false);
            }}
          >
            Save
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            Display name
            <Input value={draft.displayName} onChange={(e) => setDraft({ ...draft, displayName: e.target.value })} maxLength={30} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            <span>
              Bio <span className="font-semibold text-muted">(optional — please don’t include your school, location or contact details)</span>
            </span>
            <Textarea value={draft.bio} onChange={(e) => setDraft({ ...draft, bio: e.target.value })} maxLength={200} />
          </label>
          <Link to="/app/avatar" className="group inline-flex items-center gap-1 text-sm font-extrabold text-leaf" onClick={() => setEdit(false)}>
            Change avatar <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </Modal>
    </div>
  );
}
