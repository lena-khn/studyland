import { analyticsBuilt, analyticsOff, setAnalyticsOff } from '@/services/analytics';
import { usePlus } from '@/stores/plus';
import { PlusStar } from '@/features/plus/PlusMark';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, LogOut, Moon, Sun, MonitorSmartphone, Trash2, Upload } from 'lucide-react';
import { useSettings, type NotifCategory, type Theme } from '@/stores/settings';
import { useGame } from '@/stores/game';
import { usePlan } from '@/stores/plan';
import { useTimer } from '@/stores/timer';
import { useSound } from '@/stores/sound';
import { useAuth } from '@/stores/auth';
import { Button, Card, Confirm, Input, PageHeader, SectionTitle, Select, Toggle } from '@/components/ui';
import { NavIcon, type NavIconName } from '@/components/illustrations';
import { SoundMixer } from '@/features/sound/SoundMixer';
import { ThemeThumb } from '@/components/ThemeThumb';
import type { LandTheme } from '@/components/GardenBackdrop';
import { cn, downloadBlob } from '@/lib/utils';
import { clearAllLocalData } from '@/lib/idbStorage';
import { supabase, cloudEnabled } from '@/services/supabase';
import { cloud } from '@/services/cloud';
import { friends } from '@/services/social';

const CATS: Array<[NotifCategory, string]> = [
  ['session', 'Focus session completed'],
  ['break', 'Breaks that have ended'],
  ['deadline', 'Upcoming assignments'],
  ['exam', 'Upcoming exams'],
  ['achievement', 'Achievements unlocked'],
  ['friend', 'Friends, invites and gifts'],
  ['unlock', 'New pieces unlocked'],
  ['weekly', 'Balanced week bonus'],
];

/** Grouped settings card with an illustrated section badge (one tint per section). */
function Group({ title, icon, tint, hint, id, children }: { title: string; icon: NavIconName; tint: string; hint?: string; id?: string; children: React.ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-32 p-5 md:p-6">
      <SectionTitle
        icon={
          <span className={cn('grid h-10 w-10 place-items-center rounded-control', tint)}>
            <NavIcon name={icon} size={28} />
          </span>
        }
      >
        {title}
      </SectionTitle>
      {hint && <p className="-mt-1 mb-3 text-muted">{hint}</p>}
      <div className="flex flex-col">{children}</div>
    </Card>
  );
}

/** Plan summary: the way in to Settings → Subscription. Never hides anything free. */
function SubscriptionGroup() {
  const ent = usePlus((s) => s.ent);
  const age = useGame((s) => s.profile.ageGroup);
  if (age === 'child') return null;
  return (
    <Card id="subscription" className="scroll-mt-32 flex flex-wrap items-center gap-4 p-5 md:p-6">
      <span className="grid h-10 w-10 place-items-center rounded-control bg-butter">
        <PlusStar size={24} title={null} />
      </span>
      <div className="min-w-[12rem] flex-1">
        <p className="font-display text-lg font-bold">{ent.plus ? 'StudyLand Plus' : 'Billing & subscription'}</p>
        <p className="text-muted">
          {ent.status === 'trial'
            ? 'Your free week is on. It ends by itself and nothing is charged.'
            : ent.plus
            ? ent.cancelAtPeriodEnd
              ? 'Cancelled. Plus stays until the end of your paid period.'
              : 'Thank you for supporting StudyLand.'
            : ent.lapsed
              ? 'Your Plus has ended. Everything you made is still here.'
              : 'You’re on Free, which includes everything you need to study.'}
        </p>
      </div>
      <Link to="/app/settings/subscription">
        <Button size="sm" variant="secondary">
          {ent.plus || ent.lapsed ? 'manage' : 'plans'}
        </Button>
      </Link>
    </Card>
  );
}

function UsageToggle() {
  const [on, setOn] = useState(() => !analyticsOff());
  return <Toggle checked={on} onChange={(v) => (setAnalyticsOff(!v), setOn(v))} label="Help improve StudyLand" description="Counts which features get used. Never what you write, study or say." />;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2 font-bold">
      {label}
      {children}
    </label>
  );
}

const SURROUNDINGS: Array<{ id: LandTheme; name: string }> = [
  { id: 'meadow', name: 'Flower Meadow' },
  { id: 'forest', name: 'Forest Garden' },
  { id: 'riverside', name: 'Riverside' },
  { id: 'blossom', name: 'Cherry Blossom' },
  { id: 'countryside', name: 'Countryside' },
];
const SECTIONS: Array<[id: string, label: string]> = [
  ['appearance', 'Appearance'],
  ['focus', 'Focus'],
  ['audio', 'Audio'],
  ['notifications', 'Notifications'],
  ['privacy', 'Privacy'],
  ['subscription', 'Subscription'],
  ['account', 'Account & data'],
];

const THEMES: Array<{ id: Theme; label: string; note: string; icon: React.ReactNode; swatch: string }> = [
  { id: 'light', label: 'Light', note: 'Recommended · sunny garden', icon: <Sun size={18} />, swatch: 'bg-[linear-gradient(180deg,#d9f1fb_0_55%,#c9ebcb_55%)]' },
  { id: 'system', label: 'Match my device', note: 'Follows your system setting', icon: <MonitorSmartphone size={18} />, swatch: 'bg-[linear-gradient(90deg,#d9f1fb_0_50%,#2a3631_50%)]' },
  { id: 'dark', label: 'Dark', note: 'Optional · evening garden', icon: <Moon size={18} />, swatch: 'bg-[linear-gradient(180deg,#2c4a55_0_55%,#36503f_55%)]' },
];

export default function SettingsPage() {
  const s = useSettings();
  const landTheme = useGame((g) => (g.profile.landTheme ?? 'meadow') as LandTheme);
  const updateProfile = useGame((g) => g.updateProfile);
  const user = useAuth((st) => st.user);
  const nav = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pw, setPw] = useState('');
  const [email, setEmail] = useState(user?.email ?? '');
  const [blocked, setBlocked] = useState<Array<{ blocked: string; profile: { display_name: string } }>>([]);

  useEffect(() => {
    if (user && cloudEnabled) friends.blocked().then(setBlocked as never).catch(() => undefined);
  }, [user]);

  const setPrivacy = (p: Partial<typeof s.privacy>) => {
    s.setPrivacy(p);
    cloud.saveProfile({ privacy: { ...useSettings.getState().privacy } });
  };

  const exportData = () => {
    const g = useGame.getState();
    const data = {
      exportedAt: new Date().toISOString(),
      app: 'StudyLand',
      profile: g.profile,
      avatar: g.avatar,
      companion: g.companion,
      wallet: g.wallet,
      owned: g.owned,
      house: g.house,
      achievements: g.achievements,
      notifications: g.notifications,
      plan: { tasks: usePlan.getState().tasks, subjects: usePlan.getState().subjects, events: usePlan.getState().events, notes: usePlan.getState().notes },
      sessions: useTimer.getState().history,
      settings: { ...useSettings.getState() },
      sound: { volumes: useSound.getState().volumes, presets: useSound.getState().presets },
    };
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `studyland-export-${new Date().toISOString().slice(0, 10)}.json`);
  };

  const deleteAccount = async () => {
    if (supabase && user) {
      const { error } = await supabase.rpc('delete_my_account');
      if (error) {
        setMsg(`Couldn’t delete your cloud account: ${error.message}`);
        return;
      }
      await supabase.auth.signOut();
    }
    await clearAllLocalData();
    useGame.getState().resetAll();
    usePlan.setState({ tasks: [], subjects: [], events: [], notes: [] });
    useTimer.setState({ history: [], active: null, cycle: 0, summary: null });
    useSettings.getState().reset();
    nav('/', { replace: true });
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <PageHeader mascot={{ who: 'llama', prop: 'gear' }} title="Settings" subtitle="Make StudyLand feel just right for you." art={<NavIcon name="settings" size={40} />} />
      <nav aria-label="Settings sections" className="sl-hud sl-noscrollbar sticky top-[3.6rem] z-20 -mt-1 flex gap-1 overflow-x-auto rounded-full p-1 md:top-[4.1rem]">
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="shrink-0 rounded-full px-3.5 py-1.5 text-sm font-extrabold text-muted transition-colors hover:bg-accent-wash hover:text-ink">
            {label}
          </a>
        ))}
      </nav>
      {msg && (
        <p className="anim-rise rounded-tile bg-butter px-4 py-3 font-bold shadow-soft" role="status">
          {msg}
        </p>
      )}

      <Group id="appearance" title="Appearance" icon="avatar" tint="bg-lav" hint="Light is StudyLand’s home look. Dark is a calm evening garden, if you prefer it.">
        <p className="pt-1 font-bold" id="theme-label">
          Theme
        </p>
        <div role="radiogroup" aria-labelledby="theme-label" className="grid grid-cols-3 gap-2 py-2 sm:gap-3">
          {THEMES.map((t) => {
            const on = s.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => s.set({ theme: t.id })}
                className={cn(
                  'group flex flex-col gap-2 rounded-tile p-3 text-left transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5',
                  on ? 'bg-card shadow-[0_0_0_var(--sl-line)_var(--sl-outline),0_0_0_5px_var(--sl-honey)]' : 'bg-bg2 shadow-[inset_0_0_0_1px_var(--sl-border)] hover:shadow-[inset_0_0_0_1px_#9fd3a6]',
                )}
              >
                <span className={cn('h-10 w-full rounded-control ring-1 ring-ink/10 transition-transform group-hover:-rotate-1 sm:h-14', t.swatch)} aria-hidden />
                <span className="flex items-center gap-1.5 text-sm font-extrabold sm:text-base">
                  <span className="max-sm:hidden">{t.icon}</span> {t.id === 'system' ? <><span className="sm:hidden">Auto</span><span className="max-sm:hidden">{t.label}</span></> : t.label}
                </span>
                <span className="text-sm font-semibold text-muted max-sm:hidden">{t.note}</span>
              </button>
            );
          })}
        </div>
        <fieldset className="py-2">
          <legend className="font-bold">Your land’s surroundings</legend>
          <p className="mb-2 text-sm text-muted">The view around your plot. Your house stays exactly as it is.</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-2.5" role="radiogroup" aria-label="Land surroundings">
            {SURROUNDINGS.map((t) => {
              const on = landTheme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => updateProfile({ landTheme: t.id })}
                  className={cn('group overflow-hidden rounded-control bg-bg2 text-left transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5', on ? 'shadow-[0_0_0_var(--sl-line)_var(--sl-outline),0_0_0_5px_var(--sl-honey)]' : 'shadow-[inset_0_0_0_1px_var(--sl-border)]')}
                >
                  <ThemeThumb theme={t.id} className="block h-16 w-full transition-transform duration-300 group-hover:scale-105" />
                  <span className={cn('block px-2.5 py-1.5 text-xs font-extrabold', on ? 'text-accent-ink dark:text-ink' : 'text-muted')}>{t.name}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="py-2">
          <legend className="font-bold">Time of day in your world</legend>
          <p className="mb-2 text-sm text-muted">Automatic follows your clock on your land; towns share one town clock. Or pick your favourite moment.</p>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Time of day">
            {(['auto', 'morning', 'afternoon', 'sunset', 'night'] as const).map((id) => (
              <button
                key={id}
                role="radio"
                aria-checked={(s.environment ?? 'auto') === id}
                onClick={() => s.set({ environment: id })}
                className={cn('rounded-full px-3.5 py-1.5 text-sm font-extrabold transition-colors', (s.environment ?? 'auto') === id ? 'bg-inkfill text-on-ink shadow-[var(--sl-drop-sm)]' : 'bg-ink/[0.05] text-muted hover:text-ink')}
              >
                {id === 'auto' ? 'Automatic' : id[0].toUpperCase() + id.slice(1)}
              </button>
            ))}
          </div>
        </fieldset>
        <Toggle checked={s.reducedMotion} onChange={(v) => s.set({ reducedMotion: v })} label="Reduce motion" description="Pauses decorative animations. Your device’s setting is respected automatically too." />
        <Toggle checked={s.lightScenes} onChange={(v) => s.set({ lightScenes: v })} label="Lightweight worlds" description="Shows My Land as a still illustration: no animated sky, particles or parallax. Easier on older devices and batteries." />
        <Row label="Interface size">
          <Select value={s.uiScale} onChange={(e) => s.set({ uiScale: Number(e.target.value) })} className="w-48">
            <option value={0.9}>Compact</option>
            <option value={1}>Default</option>
            <option value={1.1}>Large</option>
            <option value={1.25}>Extra large</option>
          </Select>
        </Row>
      </Group>

      <Group id="focus" title="Focus" icon="focus" tint="bg-butter" hint="Your usual rhythm. A little progress is still progress.">
        <div className="mb-2 grid grid-cols-2 gap-3 rounded-tile bg-[color-mix(in_srgb,var(--sl-yellow)_28%,var(--sl-card))] p-3 sm:grid-cols-4">
          {(
            [
              ['focusMin', 'Focus (min)'],
              ['shortMin', 'Short break'],
              ['longMin', 'Long break'],
              ['longEvery', 'Long break every'],
            ] as const
          ).map(([k, l]) => (
            <label key={k} className="flex flex-col gap-1 text-sm font-bold">
              {l}
              <Input type="number" min={1} max={k === 'longEvery' ? 12 : 180} value={s[k]} onChange={(e) => s.set({ [k]: Math.max(1, Math.min(k === 'longEvery' ? 12 : 180, Number(e.target.value) || 1)) })} />
            </label>
          ))}
          <label className="flex flex-col gap-1 text-sm font-bold">
            Daily goal (min)
            <Input type="number" min={0} max={600} value={s.dailyGoalMin} onChange={(e) => {
                const v = Math.max(0, Math.min(600, Number(e.target.value) || 0));
                s.set({ dailyGoalMin: v });
                cloud.saveProfile({ daily_goal_min: v });
              }} />
          </label>
        </div>
        <Toggle checked={s.completionSound} onChange={(v) => s.set({ completionSound: v })} label="Completion chime" />
        <Toggle checked={s.autoStartBreaks} onChange={(v) => s.set({ autoStartBreaks: v })} label="Start breaks automatically" />
        <Toggle checked={s.autoStartFocus} onChange={(v) => s.set({ autoStartFocus: v })} label="Start next focus automatically" />
      </Group>

      <Group id="audio" title="Audio" icon="companion" tint="bg-sky">
        <SoundMixer />
        <Toggle checked={s.muteAmbientOnAlerts} onChange={(v) => s.set({ muteAmbientOnAlerts: v })} label="Quiet ambient audio during alerts" />
      </Group>

      <Group id="notifications" title="Notifications" icon="bell" tint="bg-peach" hint="Gentle nudges only — keep the ones that help.">
        <Toggle checked={s.notifEnabled} onChange={(v) => s.set({ notifEnabled: v })} label="All notifications" />
        <Toggle
          checked={s.browserNotifs && typeof Notification !== 'undefined' && Notification.permission === 'granted'}
          onChange={async (v) => {
            if (!v) return s.set({ browserNotifs: false });
            if (typeof Notification === 'undefined') return setMsg('This browser can’t show pop-ups. On an iPhone or iPad, add StudyLand to your Home Screen first, then turn this on from there.');
            const p = await Notification.requestPermission();
            s.set({ browserNotifs: p === 'granted' });
            if (p !== 'granted') setMsg('Notification permission was not granted. You can change this in your browser settings.');
          }}
          label="Browser notifications"
          description="Only when StudyLand is in the background. Requires permission."
        />
        <div className="my-2 grid gap-x-6 rounded-tile bg-bg2 px-4 py-2 sm:grid-cols-2">
          {CATS.map(([k, l]) => (
            <Toggle key={k} checked={s.notifCategories[k]} onChange={(v) => s.set({ notifCategories: { ...s.notifCategories, [k]: v } })} label={l} />
          ))}
        </div>
        <Toggle checked={s.quietHours.enabled} onChange={(v) => s.set({ quietHours: { ...s.quietHours, enabled: v } })} label="Quiet hours" description="No browser pop-ups during this time." />
        {s.quietHours.enabled && (
          <div className="flex gap-3">
            <label className="flex flex-col gap-1 text-sm font-bold">
              From
              <Input type="time" value={s.quietHours.start} onChange={(e) => s.set({ quietHours: { ...s.quietHours, start: e.target.value } })} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-bold">
              To
              <Input type="time" value={s.quietHours.end} onChange={(e) => s.set({ quietHours: { ...s.quietHours, end: e.target.value } })} />
            </label>
          </div>
        )}
      </Group>

      <Group id="privacy" title="Privacy" icon="friends" tint="bg-mint" hint="Everything is private by default. Your email, schedule and statistics are never shown publicly.">
        {analyticsBuilt && <UsageToggle />}
        <Row label="Who can see my profile">
          <Select value={s.privacy.profileVisibility} onChange={(e) => setPrivacy({ profileVisibility: e.target.value as 'private' | 'friends' })} className="w-48">
            <option value="private">Only me</option>
            <option value="friends">Friends</option>
          </Select>
        </Row>
        <Row label="Who can visit my house">
          <Select value={s.privacy.houseVisibility} onChange={(e) => setPrivacy({ houseVisibility: e.target.value as 'private' | 'friends' | 'public' })} className="w-48">
            <option value="private">Only me</option>
            <option value="friends">Friends</option>
            <option value="public">Anyone with a link</option>
          </Select>
        </Row>
        <Row label="Friend requests">
          <Select value={s.privacy.friendRequests} onChange={(e) => setPrivacy({ friendRequests: e.target.value as 'everyone' | 'nobody' })} className="w-48">
            <option value="everyone">Anyone who finds me</option>
            <option value="nobody">Nobody</option>
          </Select>
        </Row>
        <Toggle checked={s.privacy.discoverable} onChange={(v) => setPrivacy({ discoverable: v })} label="Findable by username" description="Off by default. When off, nobody can search for you." />
        <Toggle checked={s.privacy.onlineStatus} onChange={(v) => setPrivacy({ onlineStatus: v })} label="Show my study status to friends" description="Focusing, on a break or available. Never your exact activity." />
        <Toggle checked={s.privacy.showcaseOptIn} onChange={(v) => setPrivacy({ showcaseOptIn: v })} label="Allow my house in the Town Showcase" />
        <Toggle checked={s.privacy.rankingOptIn} onChange={(v) => setPrivacy({ rankingOptIn: v })} label="Join the capped weekly balance board" description="Only capped, balanced points are ranked — never raw study hours." />
        <Toggle checked={s.privacy.activitySharing} onChange={(v) => setPrivacy({ activitySharing: v })} label="Share achievements with friends" />
        {user && (
          <div className="mt-3 rounded-tile bg-bg2 p-4">
            <h3 className="mb-1.5 text-base">Blocked users</h3>
            {blocked.length === 0 ? (
              <p className="text-muted">You haven’t blocked anyone.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {blocked.map((b) => (
                  <li key={b.blocked} className="flex items-center justify-between rounded-xl bg-card px-3 py-1.5 font-bold shadow-soft">
                    {b.profile?.display_name ?? 'User'}
                    <Button size="sm" variant="ghost" onClick={() => friends.unblock(b.blocked).then(() => setBlocked((l) => l.filter((x) => x.blocked !== b.blocked)))}>
                      Unblock
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Group>

      <SubscriptionGroup />

      <Group id="account" title="Account & data" icon="home" tint="bg-pink">
        {!cloudEnabled ? (
          <p className="text-muted">You’re in local guest mode. Everything is saved on this device only.</p>
        ) : !user ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="w-full text-muted">You’re in guest mode. Create an account to sync across devices and study with friends.</p>
            <Link to="/signup">
              <Button size="sm">Create account</Button>
            </Link>
            <Link to="/login">
              <Button size="sm" variant="secondary">
                Sign in
              </Button>
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <form
              className="flex items-end gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const { error } = await supabase!.auth.updateUser({ email });
                setMsg(error ? error.message : 'Check both inboxes to confirm your new email.');
              }}
            >
              <label className="flex flex-1 flex-col gap-1 text-sm font-bold">
                Email
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              </label>
              <Button type="submit" variant="secondary">
                Update
              </Button>
            </form>
            <form
              className="flex items-end gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (pw.length < 8) return setMsg('Use at least 8 characters.');
                const { error } = await supabase!.auth.updateUser({ password: pw });
                setPw('');
                setMsg(error ? error.message : 'Password updated.');
              }}
            >
              <label className="flex flex-1 flex-col gap-1 text-sm font-bold">
                New password
                <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" minLength={8} />
              </label>
              <Button type="submit" variant="secondary">
                Change
              </Button>
            </form>
            <Button variant="secondary" className="self-start" onClick={() => supabase!.auth.signOut().then(() => nav('/'))}>
              <LogOut size={16} /> Log out
            </Button>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2 rounded-tile bg-bg2 p-3">
          <Button variant="secondary" onClick={exportData}>
            <Download size={16} /> Export my data
          </Button>
          <ImportButton onDone={setMsg} />
          <Button variant="danger" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={16} /> Delete account & data
          </Button>
        </div>
      </Group>
      <Confirm
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={deleteAccount}
        title="Delete everything?"
        body={user ? 'This permanently deletes your StudyLand account, house, points, tasks and history from our servers and this device. This cannot be undone.' : 'This permanently erases your house, points, tasks and history from this device. This cannot be undone.'}
        confirmLabel="Delete forever"
        danger
      />
    </div>
  );
}

/** Restores a guest-mode export on this device (local only — never changes server balances). */
function ImportButton({ onDone }: { onDone: (m: string) => void }) {
  const user = useAuth((s) => s.user);
  if (user) return null;
  return (
    <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-2xl bg-card px-5 font-extrabold shadow-[0_4px_0_0_var(--sl-border),0_8px_18px_-12px_rgba(57,71,62,.35)] ring-1 ring-line transition-transform focus-within:outline focus-within:outline-[3px] focus-within:outline-brand hover:-translate-y-px">
      <Upload size={16} /> Restore backup
      <input
        type="file"
        accept="application/json"
        className="sr-only"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          if (f.size > 5_000_000) return onDone('That file is too large.');
          try {
            const d = JSON.parse(await f.text());
            if (d.app !== 'StudyLand') throw new Error('bad');
            useGame.getState().importState({ profile: d.profile, avatar: d.avatar, companion: d.companion, wallet: d.wallet, owned: d.owned, house: d.house, achievements: d.achievements });
            usePlan.getState().importState(d.plan ?? {});
            useTimer.setState({ history: d.sessions ?? [] });
            onDone('Backup restored on this device.');
          } catch {
            onDone('That doesn’t look like a StudyLand export.');
          }
        }}
      />
    </label>
  );
}
