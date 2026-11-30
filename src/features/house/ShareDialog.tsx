import { useRef, useState, type ReactNode } from 'react';
import { Copy, Download, Link2 } from 'lucide-react';
import { Button, Modal, Toggle } from '@/components/ui';
import { HouseScene, type SceneHandle } from '@/engine/HouseScene';
import { useGame } from '@/stores/game';
import { renderCard } from '@/lib/exportImage';
import { downloadBlob } from '@/lib/utils';
import { encodeShare } from '@/lib/share';
import { houseStats } from '@/engine/layout';

export function ShareDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const house = useGame((s) => s.house);
  const snapshots = useGame((s) => s.snapshots);
  const profile = useGame((s) => s.profile);
  const avatar = useGame((s) => s.avatar);
  const companion = useGame((s) => s.companion);
  const [includeName, setIncludeName] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const nowRef = useRef<SceneHandle>(null);
  const extRef = useRef<SceneHandle>(null);
  const beforeRef = useRef<SceneHandle>(null);
  const before = snapshots[0]?.house;
  const name = includeName ? profile.displayName || null : null;
  const st = houseStats(house);

  const run = async (kind: string, fn: () => Promise<void>) => {
    setBusy(kind);
    setErr(null);
    try {
      await fn();
    } catch {
      setErr('Something went wrong while creating the image. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Share your home" wide>
      <p className="-mt-2 mb-4 text-muted">Proud of your little corner of the world? Make a picture or a preview link to share it.</p>
      <div className="grid gap-3 md:grid-cols-3">
        <Frame label="Inside" tone="bg-sky/60">
          <HouseScene ref={nowRef} house={house} view="interior" wallMode="cutaway" interactive={false} className="relative h-44 w-full" />
        </Frame>
        <Frame label="Outside" tone="bg-sky/60">
          <HouseScene ref={extRef} house={house} view="exterior" interactive={false} className="relative h-44 w-full" />
        </Frame>
        <Frame label="Where you started" tone="bg-peach/60">
          {before ? <HouseScene ref={beforeRef} house={before} view="exterior" interactive={false} className="relative h-44 w-full" /> : <div className="relative grid h-44 place-items-center px-4 text-center text-sm font-bold text-muted">No “before” snapshot yet</div>}
        </Frame>
      </div>
      <div className="mt-4 rounded-[1.4rem] bg-card px-4 py-1 shadow-soft ring-1 ring-line/70">
      <Toggle checked={includeName} onChange={setIncludeName} label="Include my display name" description="Off by default. Images and links never include your email, tasks, schedule or statistics." />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          disabled={!!busy}
          onClick={() =>
            run('png', async () => {
              const blob = await renderCard([nowRef.current!.svg!, extRef.current!.svg!], { title: 'My StudyLand home', subtitle: `${st.indoorTiles} tiles · ${st.storeys || 0} storeys · ${st.furniture} cozy things`, name }, ['Inside', 'Outside']);
              downloadBlob(blob, 'studyland-home.png');
            })
          }
        >
          <Download size={18} /> {busy === 'png' ? 'Drawing…' : 'Download PNG'}
        </Button>
        <Button
          variant="secondary"
          disabled={!!busy || !before}
          onClick={() =>
            run('ba', async () => {
              const blob = await renderCard([beforeRef.current!.svg!, extRef.current!.svg!], { title: 'From empty land to home', subtitle: 'Built one study session at a time', name }, ['Before', 'Now']);
              downloadBlob(blob, 'studyland-before-after.png');
            })
          }
        >
          <Download size={18} /> Before & after
        </Button>
        <Button
          variant="secondary"
          disabled={!!busy}
          onClick={() =>
            run('link', async () => {
              const code = await encodeShare({ v: 1, house, name: name ?? undefined, avatar, companion: companion.kind });
              setLink(`${location.origin}/visit#${code}`);
            })
          }
        >
          <Link2 size={18} /> Create preview link
        </Button>
      </div>
      {link && (
        <div className="anim-pop mt-3 flex items-center gap-2 rounded-[1.25rem] bg-mint/60 p-2 pl-3">
          <input readOnly value={link} className="min-w-0 flex-1 bg-transparent px-1 text-sm font-bold outline-none" aria-label="Share link" onFocus={(e) => e.currentTarget.select()} />
          <Button size="sm" variant="secondary" onClick={() => navigator.clipboard?.writeText(link)}>
            <Copy size={16} /> Copy
          </Button>
        </div>
      )}
      <p className="mt-3 text-xs text-muted">Preview links contain only your house layout (and your name if you chose to include it), stored inside the link itself — nothing is uploaded.</p>
      {err && <p className="mt-2 rounded-2xl bg-danger/10 px-3 py-2 text-sm font-bold text-danger">{err}</p>}
    </Modal>
  );
}

function Frame({ label, tone, children }: { label: string; tone: string; children: ReactNode }) {
  return (
    <figure className="group flex flex-col gap-1.5">
      <div className={`relative overflow-hidden rounded-[1.35rem] ${tone} transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:rotate-[-0.6deg]`}>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-mint/70" aria-hidden />
        {children}
      </div>
      <figcaption className="text-center font-display text-sm font-semibold">{label}</figcaption>
    </figure>
  );
}
