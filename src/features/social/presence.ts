import { useEffect, useState } from 'react';
import { supabase } from '@/services/supabase';
import { useAuth } from '@/stores/auth';
import { useSettings } from '@/stores/settings';
import { useTimer } from '@/stores/timer';
import { isBreak } from '@/game/timer';

export type Status = 'focusing' | 'break' | 'available';
export interface PresenceInfo {
  user_id: string;
  status: Status;
  name: string;
}

/** Voluntary town-wide presence. Only shared when the user enables “Show online status”. */
export function useTownPresence() {
  const user = useAuth((s) => s.user);
  const share = useSettings((s) => s.privacy.onlineStatus);
  const active = useTimer((s) => s.active);
  const [peers, setPeers] = useState<Record<string, PresenceInfo>>({});
  const status: Status = active?.running ? (isBreak(active.mode) ? 'break' : 'focusing') : 'available';

  useEffect(() => {
    if (!supabase || !user) return;
    const ch = supabase.channel('town-presence', { config: { private: true, presence: { key: user.id } } });
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState<PresenceInfo>();
      const next: Record<string, PresenceInfo> = {};
      Object.entries(st).forEach(([k, v]) => v[0] && (next[k] = v[0]));
      setPeers(next);
    });
    ch.subscribe(async (s) => {
      if (s === 'SUBSCRIBED' && share) await ch.track({ user_id: user.id, status, name: '' });
    });
    return () => {
      supabase?.removeChannel(ch);
    };
  }, [user, share, status]);
  return peers;
}
