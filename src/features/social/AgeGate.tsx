/**
 * Asks for an age group once, for accounts that never gave one. Shared rooms keep age groups apart, and
 * the server treats "not answered" as a teen: without this, an adult's room quietly refuses their
 * adult friends. If this device already knows the answer (from onboarding), it is simply sent.
 */
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Button, Modal } from '@/components/ui';
import { useAuth } from '@/stores/auth';
import { useGame } from '@/stores/game';
import { useSettings } from '@/stores/settings';
import { cloud } from '@/services/cloud';

type Age = 'child' | 'teen' | 'adult';
const OPTIONS: Array<[Age, string]> = [
  ['child', 'Under 13'],
  ['teen', '13–17'],
  ['adult', '18 or older'],
];

export function AgeGate() {
  const asked = useAuth((s) => !!s.user && s.serverAge === null);
  const onboarded = useGame((s) => s.profile.onboarded);
  const known = useGame((s) => s.profile.ageGroup);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  // it can wait until the next visit, except on an invite link, which can't be opened without it
  const [later, setLater] = useState(false);
  const joining = useLocation().pathname.startsWith('/join/');

  const save = async (age: Age) => {
    const uid = useAuth.getState().user?.id;
    setBusy(true);
    setErr(false);
    const ok = await cloud.saveProfile({ age_group: age });
    setBusy(false);
    if (useAuth.getState().user?.id !== uid) return;
    if (!ok) return setErr(true);
    useGame.getState().updateProfile({ ageGroup: age });
    if (age === 'child') useSettings.getState().setPrivacy({ discoverable: false, friendRequests: 'nobody' });
    useAuth.setState({ serverAge: age });
  };
  useEffect(() => {
    if (asked && known) void save(known);
  }, [asked, known]);

  return (
    <Modal open={asked && onboarded && (!known || err) && (!later || joining)} onClose={() => setLater(true)} title="How old are you?">
      <p className="text-muted">We only use this to keep friends and study rooms safe. Rooms are shared with people in your own age group.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {OPTIONS.map(([id, label]) => (
          <Button key={id} variant="secondary" disabled={busy} onClick={() => void save(id)}>
            {label}
          </Button>
        ))}
      </div>
      {err && (
        <p role="alert" className="mt-3 text-sm font-semibold text-danger">
          That didn’t save. Check your connection and choose again.
        </p>
      )}
    </Modal>
  );
}
