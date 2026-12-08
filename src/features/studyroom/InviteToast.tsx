/**
 * Live study-room invitations.
 *
 * When the server notifies me of a room invitation (realtime, or on catch-up after
 * reconnecting), we re-read the lobby — the source of truth for pending invitations — and
 * show each one as a quiet card with a one-tap Join. Joining goes through
 * respond_room_invite(), exactly like the Together page, then straight into the room.
 * "Later" only hides the card; the invitation stays in Together until answered.
 */
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { create } from 'zustand';
import { AnimatePresence, motion } from 'motion/react';
import { rooms, type LobbyRoom } from '@/services/social';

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

export function InviteToast() {
  const nav = useNavigate();
  const loc = useLocation();
  const { pending, dismissed, dismiss, refresh } = useInvites();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // the Together page shows invitations inline; inside a room we never interrupt
  const quiet = loc.pathname === '/app/community' || loc.pathname.startsWith('/app/study/') || loc.pathname.startsWith('/app/focus');
  useEffect(() => {
    refresh();
  }, [refresh]);

  const show = quiet ? [] : pending.filter((r) => !dismissed.includes(r.id)).slice(0, 2);

  const join = async (r: LobbyRoom) => {
    setBusy(r.id);
    setErr(null);
    try {
      await rooms.respondInvite(r.id, true);
      dismiss(r.id);
      nav(`/app/study/${r.id}`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-[45] flex w-[min(26rem,calc(100vw-1.5rem))] -translate-x-1/2 flex-col gap-2 md:bottom-6" aria-live="polite">
      <AnimatePresence>
        {show.map((r) => (
          <motion.div
            key={r.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.25, ease: [0.2, 0.8, 0.3, 1] }}
            className="sl-surface pointer-events-auto flex items-center gap-3 p-3 pl-4"
            role="dialog"
            aria-label={`Study invitation from ${r.invited_by}`}
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-terra" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{r.invited_by} invited you to study</span>
              <span className="block truncate text-xs text-muted">
                {r.name}
                {r.here_now > 0 ? ` · ${r.here_now} inside` : ''}
              </span>
              {err && busy === null && <span className="block text-xs text-danger">{err}</span>}
            </span>
            <button onClick={() => dismiss(r.id)} className="rounded-control px-2.5 py-1.5 text-sm font-medium text-muted hover:bg-ink/[0.05] hover:text-ink">
              Later
            </button>
            <button onClick={() => join(r)} disabled={busy === r.id} className="rounded-control bg-accent px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-accent-edge disabled:opacity-60">
              {busy === r.id ? 'Joining…' : 'Join'}
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
