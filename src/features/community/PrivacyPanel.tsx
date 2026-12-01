/**
 * Privacy & safety controls for the community. Changes are stored locally and pushed to the
 * server by CommunityLive, where they are enforced (presence, messages, gifts, profile).
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, EyeOff, Volume2 } from 'lucide-react';
import { useSettings, type Settings } from '@/stores/settings';
import { friends } from '@/services/social';
import { Button, Modal, Select, Toggle } from '@/components/ui';

type P = Settings['privacy'];

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[1.1rem] bg-bg2 px-3.5 py-2.5">
      <div className="min-w-[12rem] flex-1">
        <p className="font-extrabold">{label}</p>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export function PrivacyPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const p = useSettings((s) => s.privacy);
  const set = useSettings((s) => s.setPrivacy);
  const [people, setPeople] = useState<Awaited<ReturnType<typeof friends.blockedAndMuted>> | null>(null);
  useEffect(() => {
    if (open) friends.blockedAndMuted().then(setPeople).catch(() => setPeople([]));
  }, [open]);
  const sel = <K extends keyof P>(k: K, v: string) => set({ [k]: v } as Partial<P>);

  return (
    <Modal open={open} onClose={onClose} title="Privacy & safety" wide>
      <div className="flex flex-col gap-2.5">
        <Row label="Online status" hint="“Everyone” also lets you walk around the live town.">
          <Select value={p.onlineVisibility} onChange={(e) => sel('onlineVisibility', e.target.value)} className="w-44" aria-label="Who sees my online status">
            <option value="everyone">Everyone</option>
            <option value="friends">Friends only</option>
            <option value="nobody">Nobody</option>
          </Select>
        </Row>
        <Row label="Profile">
          <Select value={p.profileVisibility} onChange={(e) => sel('profileVisibility', e.target.value)} className="w-44" aria-label="Who sees my profile">
            <option value="public">Everyone</option>
            <option value="friends">Friends only</option>
            <option value="private">Just the basics</option>
          </Select>
        </Row>
        <Row label="House visits">
          <Select value={p.houseVisibility} onChange={(e) => sel('houseVisibility', e.target.value)} className="w-44" aria-label="Who can visit my house">
            <option value="public">Everyone</option>
            <option value="friends">Friends only</option>
            <option value="private">Only me</option>
          </Select>
        </Row>
        <Row label="Friend requests">
          <Select value={p.friendRequests} onChange={(e) => sel('friendRequests', e.target.value)} className="w-44" aria-label="Who can send friend requests">
            <option value="everyone">Anyone</option>
            <option value="nobody">Nobody</option>
          </Select>
        </Row>
        <Row label="Private messages" hint="Only ever between friends.">
          <Select value={p.messages} onChange={(e) => sel('messages', e.target.value)} className="w-44" aria-label="Who can message me">
            <option value="friends">Friends</option>
            <option value="nobody">Nobody</option>
          </Select>
        </Row>
        <Row label="Gifts" hint="Study Points and items from friends.">
          <Select value={p.gifts} onChange={(e) => sel('gifts', e.target.value)} className="w-44" aria-label="Who can send me gifts">
            <option value="friends">Friends</option>
            <option value="nobody">Nobody</option>
          </Select>
        </Row>
        <Toggle checked={p.discoverable} onChange={(v) => set({ discoverable: v })} label="Findable by username" description="Off: people need your exact username." />
        <Toggle checked={p.activitySharing} onChange={(v) => set({ activitySharing: v })} label="Share my study minutes and badges with friends and clubs" />

        <h3 className="mt-2 font-display text-lg">Blocked & muted</h3>
        {people === null ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : people.length === 0 ? (
          <p className="rounded-[1.1rem] bg-bg2 px-3.5 py-2.5 text-sm text-muted">Nobody here.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {people.map((x) => (
              <li key={x.id} className="flex items-center gap-2 rounded-[1.1rem] bg-bg2 px-3.5 py-2">
                {x.blocked ? <Ban size={16} className="text-danger" /> : <EyeOff size={16} className="text-muted" />}
                <span className="flex-1 font-bold">{x.display_name}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    if (x.blocked) await friends.unblock(x.id).catch(() => undefined);
                    else await friends.mute(x.id, false).catch(() => undefined);
                    setPeople((l) => l?.filter((y) => y.id !== x.id) ?? null);
                  }}
                >
                  {x.blocked ? 'Unblock' : (
                    <>
                      <Volume2 size={14} /> Unmute
                    </>
                  )}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted">
          Your email, age and location are never shown to anyone. <Link to="/guidelines" className="font-bold underline">Community guidelines</Link>
        </p>
      </div>
    </Modal>
  );
}
