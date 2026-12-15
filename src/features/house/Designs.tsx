/** Saved house designs: keep a layout by name and bring it back later. Nothing is bought or lost either way. */
import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { HouseScene } from '@/engine/HouseScene';
import { withBlocks, ownedBlocks } from '@/engine/land';
import { Button, Input, Modal } from '@/components/ui';
import { TrialChip } from '@/features/plus/TrialChip';
import { accessApi, type HouseDesign } from '@/services/access';
import { openLimit, usePlus, useAllowance } from '@/stores/plus';
import { useGame } from '@/stores/game';
import { useAuth } from '@/stores/auth';

export function Designs({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (msg: string) => void }) {
  const house = useGame((s) => s.house);
  const commitHouse = useGame((s) => s.commitHouse);
  const signedIn = useAuth((s) => !!s.user);
  const a = useAllowance('design-presets');
  const [list, setList] = useState<HouseDesign[] | null>(null);
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState<string | null>(null);
  const load = useCallback(() => accessApi.designs().then(setList).catch((e: Error) => setErr(e.message)), []);
  useEffect(() => {
    if (open && signedIn) void load();
  }, [open, signedIn, load]);

  const full = !a.unlimited && a.left === 0;
  const save = async () => {
    if (!signedIn) return onClose(), openLimit('design-presets', { title: 'Saved designs' });
    if (full) return onClose(), openLimit('design-presets', { title: 'More saved designs' });
    setBusy(true);
    setErr(null);
    const r = await accessApi.saveDesign(name, house);
    setBusy(false);
    if (!r.ok) {
      if (r.limit) return onClose(), openLimit('design-presets', { title: 'More saved designs' });
      return setErr('That couldn’t be saved. Wait for “Saved” in the corner, then try again.');
    }
    setName('');
    await Promise.all([load(), usePlus.getState().refreshAccess()]);
  };
  const use = (d: HouseDesign) => {
    // land never shrinks: the design goes onto the lot you have now
    const r = commitHouse(withBlocks({ ...d.layout }, ownedBlocks(house)), { label: d.name });
    onClose();
    onDone(r.ok ? `${d.name} is on your land. Undo brings the last one back.` : r.reason ?? 'That design couldn’t be placed.');
  };
  return (
    <Modal open={open} onClose={onClose} title="Saved designs" wide>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">Keep this house by name, try something else, and come back whenever you like.</p>
        <TrialChip feature="design-presets" />
      </div>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Summer cottage" aria-label="Design name" />
        <Button type="submit" loading={busy}>
          Save this house
        </Button>
      </form>
      {err && (
        <p role="alert" className="mt-3 text-sm font-semibold text-danger">
          {err}
        </p>
      )}
      {list?.length === 0 && <p className="mt-5 rounded-tile bg-bg2 p-4 text-sm text-muted">Nothing saved yet. The house on your land right now would be a fine first one.</p>}
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {(list ?? []).map((d) => (
          <li key={d.id} className="overflow-hidden rounded-tile bg-card shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--sl-outline)_45%,transparent)]">
            <HouseScene house={d.layout} view="exterior" fit="content" interactive={false} setting="flat" className="h-36 w-full bg-[#e9f1e0]" ariaLabel={d.name} />
            <div className="flex items-center gap-2 px-3 py-2.5">
              <span className="min-w-0 flex-1 truncate font-display font-bold">{d.name}</span>
              <Button size="sm" variant="secondary" onClick={() => use(d)}>
                Use
              </Button>
              <button
                type="button"
                className="grid h-9 min-w-9 place-items-center rounded-full px-2 text-[13px] font-semibold text-muted hover:bg-ink/[0.06] hover:text-danger"
                aria-label={sure === d.id ? `Really delete ${d.name}` : `Delete ${d.name}`}
                onClick={async () => {
                  if (sure !== d.id) return setSure(d.id);
                  await accessApi.deleteDesign(d.id);
                  setSure(null);
                  await Promise.all([load(), usePlus.getState().refreshAccess()]);
                }}
              >
                {sure === d.id ? 'Delete?' : <Trash2 size={15} />}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
