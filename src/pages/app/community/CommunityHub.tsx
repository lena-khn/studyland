/**
 * Together: the town commons. Study rooms, Friends, Messages, Posts, Clubs, Houses.
 * Every section needs StudyLand Cloud and an account aged 13+; the server enforces the
 * same rules (and blocking, reporting, privacy and moderation) whatever the UI shows.
 *
 * The page opens on an illustration of the commons with *you* at the study table (see
 * features/community/Commons), then a quiet section nav; each section renders below.
 */
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { BookHeart, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { CloudGate } from '@/features/social/CloudGate';
import { PrivacyPanel } from '@/features/community/PrivacyPanel';
import { useCommunityBadges } from '@/features/community/CommunityLive';
import { EmptyArt } from '@/features/community/art';
import { CommonsScene, RisingTitle } from '@/features/community/Commons';
import { friends } from '@/services/social';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { EmptyState } from '@/components/ui';
import { cn } from '@/lib/utils';

const TABS: Array<{ to: string; label: string; end?: boolean; badge?: 'messages' | 'requests' }> = [
  { to: '/app/community', label: 'Study rooms', end: true },
  { to: '/app/community/friends', label: 'Friends', badge: 'requests' },
  { to: '/app/community/messages', label: 'Messages', badge: 'messages' },
  { to: '/app/community/posts', label: 'Discussions' },
  { to: '/app/community/clubs', label: 'Clubs' },
  { to: '/app/community/showcases', label: 'Houses & gardens' },
];

export default function CommunityHub() {
  const ageGroup = useGame((s) => s.profile.ageGroup);
  const avatar = useGame((s) => s.avatar);
  const pet = useGame((s) => s.companion);
  const role = useAuth((s) => s.role);
  const signedIn = useAuth((s) => !!s.user);
  const [privacy, setPrivacy] = useState(false);
  const home = useLocation().pathname.replace(/\/$/, '') === '/app/community';

  return (
    // one warm paper sheet for the whole commons: the town's sky shows only around its edges
    <div className="mx-auto flex max-w-6xl flex-col gap-6 overflow-hidden rounded-[2.4rem] bg-bg px-4 pb-10 shadow-[0_1px_0_rgba(43,58,50,.04),0_30px_60px_-40px_rgba(43,58,50,.45)] ring-1 ring-ink/[0.04] md:px-9">
      {/* the commons: big on the rooms home, a slim band everywhere else */}
      <header className={cn('relative -mx-4 overflow-hidden md:-mx-9', home ? 'min-h-[300px] md:min-h-[360px]' : 'min-h-[132px]')}>
        <CommonsScene avatar={avatar} pet={pet} className={cn('absolute inset-y-0 right-0', home ? 'w-full max-md:bottom-auto max-md:h-[210px] md:w-[76%]' : 'w-full opacity-60 md:w-[58%]')} />
        {/* cream fades the picture into the page on the text side */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,var(--sl-bg)_18%,color-mix(in_srgb,var(--sl-bg)_70%,transparent)_42%,transparent_66%)] max-md:bg-[linear-gradient(180deg,transparent_150px,var(--sl-bg)_215px)]" />
        <div className={cn('relative flex h-full flex-col px-4 md:px-9', home ? 'justify-end pb-2 pt-[13rem] md:justify-center md:pb-0 md:pt-0 md:[min-height:360px]' : 'justify-center [min-height:132px]')}>
          <RisingTitle text="Together" className={cn('font-display font-semibold leading-[0.9] tracking-[-0.035em] text-ink', home ? 'text-[3.4rem] md:text-[5.2rem]' : 'text-[2.6rem] md:text-[3.2rem]')} />
          {home && (
            <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55, duration: 0.5, ease: [0.2, 0.8, 0.3, 1] }} className="mt-3 max-w-[22rem] text-[1.02rem] leading-snug text-ink/70">
              A table, a timer, and the people you study with.
            </motion.p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-medium text-muted">
            {(role === 'moderator' || role === 'admin') && (
              <Link to="/app/moderation" className="inline-flex items-center gap-1.5 hover:text-ink">
                <ShieldCheck size={14} /> Moderation
              </Link>
            )}
            {signedIn && (
              <button onClick={() => setPrivacy(true)} className="inline-flex items-center gap-1.5 hover:text-ink">
                <SlidersHorizontal size={14} /> Privacy
              </button>
            )}
            <Link to="/guidelines" className="inline-flex items-center gap-1.5 hover:text-ink">
              <BookHeart size={14} /> Guidelines
            </Link>
          </div>
        </div>
      </header>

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
    <nav aria-label="Together sections" className="sl-noscrollbar -mt-1 flex gap-0.5 overflow-x-auto">
      {TABS.map((t) => {
        const n = badge(t.badge);
        return (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => cn('relative flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[14px] font-medium transition-colors duration-200', isActive ? 'text-ink' : 'text-muted hover:text-ink')}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="together-tab" className="absolute inset-0 -z-0 rounded-full bg-card shadow-[var(--sl-surface-ring),0_6px_16px_-12px_rgba(43,58,50,.4)]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <span className="relative">{t.label}</span>
                {n > 0 && (
                  <span className="relative grid h-[18px] min-w-[18px] place-items-center rounded-full bg-terra px-1 text-[10px] font-bold text-white" aria-label={`${n} new`}>
                    {n > 9 ? '9+' : n}
                  </span>
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
