/**
 * Live study-room invitations.
 *
 * When the server notifies me of a room invitation (realtime, or on catch-up after
 * reconnecting), we re-read the lobby — the source of truth for pending invitations — and
 * show each new one as a card in the notification stack with a one-tap Join and a
 * friendly ping. Joining goes through respond_room_invite(), exactly like the Together
 * page, then straight into the room. "Later" only hides the card; the invitation stays in
 * Together until answered.
 *
 * Quiet places: the Together page lists invitations inline, and inside a room or a running
 * focus session we hold them back; they appear once you're somewhere calmer.
 */
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { create } from 'zustand';
import { rooms, type LobbyRoom } from '@/services/social';
import { fire } from '@/features/notify/fx';
import { useNotify } from '@/features/notify/store';
import { useTimer } from '@/stores/timer';

const useInvites = create<{ pending: LobbyRoom[]; dismissed: string[]; refresh: () => void; dismiss: (id: string) => void }>()((set, get) => ({
  pending: [],
  dismissed: [],
  refresh: () => {
    rooms
      .lobby()
      .then((l) => set({ pending: l.filter((r) => r.invited_by) }))
      .catch(() => undefined);
  },
  dismiss: (id) => set({ dismissed: [...get().dismissed, id] }),
}));

/** Called by CommunityLive when a 'room' notification arrives. */
export const refreshInvites = () => useInvites.getState().refresh();

export const inviteKey = (roomId: string) => `invite:${roomId}`;

export function InviteToast() {
  const nav = useNavigate();
  const loc = useLocation();
  const { pending, dismissed, dismiss, refresh } = useInvites();
  const focusing = useTimer((s) => !!s.active?.running && (s.active.mode === 'focus' || s.active.mode === 'custom'));

  const quiet = loc.pathname === '/app/community' || loc.pathname.startsWith('/app/study/') || (loc.pathname.startsWith('/app/focus') && focusing);
  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (quiet) return;
    for (const r of pending.filter((x) => !dismissed.includes(x.id)).slice(0, 2)) {
      const key = inviteKey(r.id);
      void fire({
        key,
        category: 'invite',
        group: undefined,
        title: `${r.invited_by} invited you to study`,
        body: `${r.name}${r.here_now > 0 ? ` · ${r.here_now} inside` : ''}`,
        cue: 'invite',
        tone: 'social',
        icon: 'mail',
        mood: 'wave',
        motion: 'wave',
        sticky: true,
        ttl: 60_000,
        // once per invitation per day, across tabs
        claimTtl: 24 * 60 * 60_000,
        actions: [
          {
            label: 'Later',
            run: () => {
              dismiss(r.id);
              useNotify.getState().dismissKey(key);
            },
          },
          {
            label: 'Join',
            primary: true,
            run: async () => {
              try {
                await rooms.respondInvite(r.id, true);
                dismiss(r.id);
                useNotify.getState().dismissKey(key);
                nav(`/app/study/${r.id}`);
              } catch (e) {
                useNotify.getState().patch(key, { body: (e as Error).message });
              }
            },
          },
        ],
      });
    }
  }, [pending, dismissed, quiet, dismiss, nav]);

  // an invitation answered elsewhere (Together page, another tab): its card goes too
  useEffect(() => {
    const open = new Set(pending.map((r) => inviteKey(r.id)));
    useNotify
      .getState()
      .notes.filter((n) => n.key.startsWith('invite:') && !open.has(n.key))
      .forEach((n) => useNotify.getState().dismissKey(n.key));
  }, [pending]);

  return null;
}
