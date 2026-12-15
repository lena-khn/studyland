/**
 * Mounted once for signed-in cloud users. Keeps the community "alive" in the background:
 *  - online status heartbeat (only when the person chose friends/everyone visibility),
 *  - pushes privacy changes to the server,
 *  - mirrors server notifications (friend requests, invites, gifts, replies, moderator
 *    notes) into the local inbox in real time, catching up after reconnects,
 *  - keeps the unread private-message count for the nav badge.
 */
import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { useLocation } from 'react-router-dom';
import { supabase, cloudEnabled } from '@/services/supabase';
import { messages, notifications, presence, type ServerNotification } from '@/services/community';
import { cloud } from '@/services/cloud';
import { useAuth } from '@/stores/auth';
import { useGame, type Notif } from '@/stores/game';
import { useSettings } from '@/stores/settings';
import { useTimer } from '@/stores/timer';
import { isBreak } from '@/game/timer';
import { alertUser } from '@/features/engine';
import { refreshInvites } from '@/features/studyroom/InviteToast';

export const useCommunityBadges = create<{ unreadMessages: number; refresh: () => void }>()((set) => ({
  unreadMessages: 0,
  refresh: () => {
    messages
      .unreadCount()
      .then((n) => set({ unreadMessages: n }))
      .catch(() => undefined);
  },
}));

const HEARTBEAT_MS = 60_000;

/** Puts a server notice in the inbox. False when it's already there or its kind is switched off. */
function deliver(n: ServerNotification): boolean {
  // a study-room invitation: surface it live with a one-tap Join (see InviteToast)
  if (n.type === 'room') refreshInvites();
  return alertUser(n.type === 'system' ? 'system' : 'friend', n.title, n.body ?? undefined, { link: n.link ?? undefined, sid: n.id, at: Date.parse(n.created_at) || undefined });
}

/** Notices whose local copy was just read or deleted: the server should know, so other devices do too. */
export function justRead(now: Notif[], before: Notif[]): string[] {
  const waiting = new Set(now.filter((n) => n.sid && !n.read).map((n) => n.sid));
  return before.filter((n) => n.sid && !n.read && !waiting.has(n.sid)).map((n) => n.sid!);
}

/** Local copies that were read on another device since: still unread here, no longer unread there. */
export function readElsewhere(local: Notif[], unreadOnServer: string[], askedAt: number): string[] {
  return local.filter((n) => n.sid && !n.read && n.at < askedAt - 10_000 && !unreadOnServer.includes(n.sid)).map((n) => n.id);
}

export function CommunityLive() {
  const user = useAuth((s) => s.user);
  const ageGroup = useGame((s) => s.profile.ageGroup);
  const privacy = useSettings((s) => s.privacy);
  const active = useTimer((s) => s.active);
  const loc = useLocation();
  const enabled = cloudEnabled && !!user && ageGroup !== 'child';
  const status = active?.running ? (isBreak(active.mode) ? 'break' : 'focusing') : 'available';
  const place = loc.pathname.startsWith('/app/study/') ? 'study-room' : loc.pathname.startsWith('/app/town') ? 'town' : loc.pathname.startsWith('/app/community') ? 'community' : null;
  const seen = useRef(new Set<string>());

  // privacy → server (debounced; the first run after sign-in is handled by CloudSync)
  const firstPrivacy = useRef(true);
  useEffect(() => {
    if (!enabled) return;
    if (firstPrivacy.current) {
      firstPrivacy.current = false;
      return;
    }
    const t = window.setTimeout(() => void cloud.saveProfile({ privacy }), 600);
    return () => window.clearTimeout(t);
  }, [enabled, privacy]);

  // online status heartbeat
  const visible = privacy.onlineVisibility !== 'nobody';
  useEffect(() => {
    if (!enabled) return;
    if (!visible) {
      void presence.offline().catch(() => undefined);
      return;
    }
    const beat = () => void presence.heartbeat(status, place).catch(() => undefined);
    beat();
    const id = window.setInterval(beat, HEARTBEAT_MS);
    const away = () => void presence.offline().catch(() => undefined);
    window.addEventListener('pagehide', away);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('pagehide', away);
    };
  }, [enabled, visible, status, place]);

  // server notifications → local inbox
  useEffect(() => {
    if (!enabled || !user) return;
    const tell = (ids: string[]) => void notifications.markRead(ids).catch(() => undefined);
    const take = (list: ServerNotification[]) => {
      const fresh = list.filter((n) => !seen.current.has(n.id));
      fresh.forEach((n) => seen.current.add(n.id));
      fresh.reverse().forEach(deliver);
      // a notice stays unread on the server until it's read somewhere; ones you switched off don't wait
      const local = useGame.getState().notifications;
      tell(list.filter((n) => !local.some((l) => l.sid === n.id && !l.read)).map((n) => n.id));
    };
    const catchUp = () => {
      const askedAt = Date.now();
      void notifications
        .unread()
        .then((list) => {
          take(list);
          if (list.length < 50) useGame.getState().markRead(readElsewhere(useGame.getState().notifications, list.map((n) => n.id), askedAt));
        })
        .catch(() => undefined);
    };
    catchUp();
    const offRead = useGame.subscribe((s, prev) => {
      if (s.notifications !== prev.notifications) tell(justRead(s.notifications, prev.notifications));
    });
    const onVisible = () => document.visibilityState === 'visible' && catchUp();
    document.addEventListener('visibilitychange', onVisible);
    const off = notifications.subscribe(user.id, (n) => take([n]), catchUp);
    const onOnline = () => catchUp();
    window.addEventListener('online', onOnline);
    return () => {
      off();
      offRead();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [enabled, user]);

  // unread private messages badge (live: any new message I can read refreshes it)
  useEffect(() => {
    if (!enabled || !supabase) return;
    const refresh = useCommunityBadges.getState().refresh;
    refresh();
    let t = 0;
    const ch = supabase
      .channel(`badge:${user!.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => {
        window.clearTimeout(t);
        t = window.setTimeout(refresh, 400);
      })
      .subscribe((s) => s === 'SUBSCRIBED' && refresh());
    const id = window.setInterval(refresh, 120_000);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(t);
      void supabase?.removeChannel(ch);
    };
  }, [enabled, user]);

  return null;
}
