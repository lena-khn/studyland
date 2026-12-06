/**
 * Community hub: Feed, Study Rooms, Friends, Clubs, Messages, Showcases. Every tab needs
 * StudyLand Cloud and an account aged 13+; the server enforces the same rules.
 */
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { BookHeart, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { CloudGate } from '@/features/social/CloudGate';
import { PrivacyPanel } from '@/features/community/PrivacyPanel';
import { useCommunityBadges } from '@/features/community/CommunityLive';
import { EmptyArt } from '@/features/community/art';
import { friends } from '@/services/social';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { Button, EmptyState, PageHeader } from '@/components/ui';
import { NavIcon, type NavIconName } from '@/components/illustrations';
import { cn } from '@/lib/utils';

const TABS: Array<{ to: string; label: string; icon: NavIconName; tint: string; end?: boolean; badge?: 'messages' | 'requests' }> = [
  { to: '/app/community', label: 'Feed', icon: 'community', tint: '#f9bdd1', end: true },
  { to: '/app/community/rooms', label: 'Study Rooms', icon: 'focus', tint: '#ffe08a' },
  { to: '/app/community/friends', label: 'Friends', icon: 'friends', tint: '#dcd1f6', badge: 'requests' },
  { to: '/app/community/clubs', label: 'Clubs', icon: 'town', tint: '#c9ebcb' },
  { to: '/app/community/messages', label: 'Messages', icon: 'bell', tint: '#b3e3f6', badge: 'messages' },
  { to: '/app/community/showcases', label: 'Showcases', icon: 'showcase', tint: '#ffd5b8' },
];

export default function CommunityHub() {
  const ageGroup = useGame((s) => s.profile.ageGroup);
  const role = useAuth((s) => s.role);
  const signedIn = useAuth((s) => !!s.user);
  const [privacy, setPrivacy] = useState(false);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <PageHeader
        mascot={{ who: 'panda', prop: 'bubble' }}
        art={<NavIcon name="community" size={40} />}
        title="Community"
        subtitle="Study together, kindly."
        actions={
          <>
            {(role === 'moderator' || role === 'admin') && (
              <Link to="/app/moderation">
                <Button variant="leaf" size="sm">
                  <ShieldCheck size={16} /> Moderation
                </Button>
              </Link>
            )}
            {signedIn && (
              <Button variant="secondary" size="sm" onClick={() => setPrivacy(true)}>
                <SlidersHorizontal size={16} /> Privacy
              </Button>
            )}
            <Link to="/guidelines">
              <Button variant="soft" size="sm" aria-label="Community guidelines">
                <BookHeart size={16} /> <span className="hidden sm:inline">Guidelines</span>
              </Button>
            </Link>
          </>
        }
      />
      <CloudGate feature="The community">
        {ageGroup === 'child' ? (
          <EmptyState art={<EmptyArt kind="friends" />} title="The community is for ages 13 and up" body="Your house, focus timer, planner and achievements are all yours to enjoy." />
        ) : (
          <>
            <TabBar />
            <Outlet />
            <PrivacyPanel open={privacy} onClose={() => setPrivacy(false)} />
          </>
        )}
      </CloudGate>
    </div>
  );
}

function TabBar() {
  const unread = useCommunityBadges((s) => s.unreadMessages);
  const me = useAuth((s) => s.user?.id);
  const [requests, setRequests] = useState(0);
  useEffect(() => {
    friends
      .requests()
      .then((r) => setRequests(r.filter((x) => x.to_user === me).length))
      .catch(() => undefined);
  }, [me]);
  const badge = (b?: 'messages' | 'requests') => (b === 'messages' ? unread : b === 'requests' ? requests : 0);
  return (
    <nav aria-label="Community sections" className="sl-surface sl-noscrollbar flex gap-1.5 overflow-x-auto p-2">
      {TABS.map((t) => {
        const n = badge(t.badge);
        return (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              cn(
                'group flex shrink-0 items-center gap-2 rounded-control py-1.5 pl-1.5 pr-3.5 text-sm font-extrabold transition-all duration-150',
                isActive ? 'bg-accent-wash text-ink shadow-[inset_0_-3px_0_rgba(56,168,83,.25)] dark:bg-bg2' : 'text-muted hover:bg-ink/[0.04] hover:text-ink',
              )
            }
          >
            <span className="relative grid h-9 w-9 place-items-center rounded-xl transition-transform duration-200 group-hover:-rotate-6" style={{ background: `${t.tint}99` }}>
              <NavIcon name={t.icon} size={26} />
              {n > 0 && (
                <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#e5577f] px-1 text-[10px] font-black text-white ring-2 ring-white" aria-label={`${n} new`}>
                  {n > 9 ? '9+' : n}
                </span>
              )}
            </span>
            {t.label}
          </NavLink>
        );
      })}
    </nav>
  );
}
