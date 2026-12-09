/**
 * Illustrated empty states for the commons. Each one pairs a small inked scene (art.tsx) with
 * one of the plush guides, a short kind line and the single most useful next step. Callers may
 * override the words or the action; the defaults are written for a first visit.
 */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui';
import { LlamaArt, PandaArt } from '@/world/mascots';
import { EmptyArt, type EmptyKind } from './art';
import './community.css';

export type CommunityEmptyKind = 'friends' | 'messages' | 'rooms' | 'posts' | 'gifts' | 'notifications' | 'clubs';

const DEFAULTS: Record<CommunityEmptyKind, { art: EmptyKind; guide: 'panda' | 'llama'; title: string; body: string; to?: string; cta?: string }> = {
  friends: { art: 'friends', guide: 'panda', title: 'No friends here yet', body: 'Study rooms are the easiest place to meet people. Share a room link with someone you know, or search a username.', to: '/app/community', cta: 'Open a study room' },
  messages: { art: 'mailbox', guide: 'llama', title: 'Your mailbox is empty', body: 'Messages from friends land here. Say hi to someone you’ve studied with.', to: '/app/community/friends', cta: 'Find a friend' },
  rooms: { art: 'bench', guide: 'panda', title: 'Every seat is free', body: 'No one is studying in a room right now. Open one and others can join your timer.', to: '/app/community', cta: 'Start a study room' },
  posts: { art: 'noticeboard', guide: 'llama', title: 'The noticeboard is waiting', body: 'Say hello, answer today’s prompt, or share a small win.', to: '/app/community/posts', cta: 'Explore discussions' },
  gifts: { art: 'gift', guide: 'panda', title: 'No gifts yet', body: 'Little presents from friends will appear here. You can send one from your Friends list.', to: '/app/community/friends', cta: 'Visit friends' },
  notifications: { art: 'mailbox', guide: 'panda', title: 'All quiet in the garden', body: 'Nothing new right now. We’ll let you know when something blooms.' },
  clubs: { art: 'clubhouse', guide: 'llama', title: 'No clubs yet', body: 'Clubs are small groups that study, build and plan together. Start one around a subject you love.' },
};

export function CommunityEmpty({ kind, title, body, action }: { kind: CommunityEmptyKind; title?: string; body?: ReactNode; action?: ReactNode | null }) {
  const d = DEFAULTS[kind];
  const act =
    action !== undefined
      ? action
      : d.to && d.cta && (
          <Link to={d.to}>
            <Button size="sm" variant="secondary">
              {d.cta}
            </Button>
          </Link>
        );
  return (
    <div className="sl-surface flex flex-col items-center justify-center gap-2.5 px-6 py-10 text-center">
      <div className="relative mb-1 flex items-end" aria-hidden>
        <EmptyArt kind={d.art} size={124} />
        <div className="cc-breathe -ml-6 w-[4.6rem]">{d.guide === 'panda' ? <PandaArt mood="peek" sparks={false} bush={false} className="sl-inked h-auto w-full" /> : <LlamaArt mood="idle" className="sl-inked h-auto w-full" />}</div>
      </div>
      <h3 className="text-title">{title ?? d.title}</h3>
      <p className="max-w-sm text-balance text-sm leading-relaxed text-muted">{body ?? d.body}</p>
      {act}
    </div>
  );
}
