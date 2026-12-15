/**
 * /dev/art — three original StudyLand art directions, side by side, for
 * approval before any in-app art is replaced. DEV only.
 *   ?dir=a|b|c   one board at full width
 *   ?part=cast   only the character lineup (for close inspection)
 */
import { DIRS, LOFI_DAY, LOFI_NIGHT } from './directions';
import { LofiRoom } from './lofi';
import { Defs, DirProvider, type Dir } from '@/assets/lofi/kit';
import { Student } from './student';
import { CatCurled, PETS } from './pets';
import { Garden, StudyRoom } from './scenes';
import { Critter, type CritterKind, type CritterMood } from '@/assets/critters';

function Cast({ dir }: { dir: Dir }) {
  return (
    <svg viewBox="-40 -34 330 242" className="block w-full">
      <Defs />
      {dir.cast.map((l, i) => (
        <g key={l.name} transform={`translate(${i * 80} 0)`}>
          <Student look={l} />
        </g>
      ))}
    </svg>
  );
}

function Turn({ dir }: { dir: Dir }) {
  const l = dir.cast[0];
  return (
    <svg viewBox="-40 -34 330 242" className="block w-full">
      <Defs />
      <g transform="translate(0 0)"><Student look={l} view="front" /></g>
      <g transform="translate(80 0)"><Student look={l} view="three" /></g>
      <g transform="translate(150 0)"><Student look={l} view="side" /></g>
      <g transform="translate(220 0)"><Student look={dir.cast[2]} pose="sit" /></g>
    </svg>
  );
}

function Pets() {
  return (
    <div className="grid grid-cols-5 gap-1">
      {PETS.map(({ name, C }) => (
        <figure key={name} className="rounded-lg bg-white/40 p-1">
          <svg viewBox="-44 -84 88 96" className="block w-full">
            <Defs />
            <C />
          </svg>
          <figcaption className="text-center text-[10px] leading-tight opacity-70">{name}</figcaption>
        </figure>
      ))}
    </div>
  );
}

/** The art at the sizes it will actually appear in the app. */
function InApp({ dir }: { dir: Dir }) {
  const sizes = [96, 64, 44];
  return (
    <div className="flex items-end gap-4 rounded-lg bg-white/40 p-2">
      {sizes.map((px) => (
        <div key={px} className="flex flex-col items-center">
          <div className="flex items-end gap-1">
            <svg width={(px * 70) / 220} height={px} viewBox="-36 -14 74 216">
              <Defs />
              <Student look={dir.cast[px % 4 === 0 ? 0 : 3]} />
            </svg>
            <svg width={px * 0.42} height={px * 0.24} viewBox="-42 -40 84 48">
              <Defs />
              <CatCurled />
            </svg>
          </div>
          <span className="text-[10px] opacity-60">{px}px</span>
        </div>
      ))}
      <span className="ml-auto max-w-[40%] text-[11px] leading-snug opacity-70">{dir.notes.join(' · ')}</span>
    </div>
  );
}

function Board({ dir }: { dir: Dir }) {
  return (
    <DirProvider dir={dir}>
      <section className="rounded-2xl p-4" style={{ background: dir.paper }}>
        <h2 className="text-xl font-semibold">{dir.name}</h2>
        <p className="mb-2 text-sm opacity-80">{dir.tagline}</p>
        <Cast dir={dir} />
        <Turn dir={dir} />
        <Pets />
        <div className="mt-2 grid gap-2">
          <svg width={0} height={0}><Defs /></svg>
          <StudyRoom />
          <Garden />
          <InApp dir={dir} />
        </div>
      </section>
    </DirProvider>
  );
}

export default function ArtDirections() {
  const q = new URLSearchParams(window.location.search);
  const only = q.get('dir');
  const dirs = only ? DIRS.filter((d) => d.id === only) : DIRS;
  const scene = q.get('scene');
  const pets = q.get('pets');
  if (pets) {
    const kinds: CritterKind[] = ['cat', 'bunny', 'panda', 'llama', 'capybara', 'duckling', 'bear', 'fox', 'frog', 'hamster', 'penguin', 'dog', 'star', 'cloud'];
    const moods = pets.split(',') as CritterMood[];
    return (
      <div style={{ background: '#f7f3ec', padding: 12, display: 'grid', gridTemplateColumns: `repeat(${moods.length}, 150px)`, gap: 6 }}>
        {kinds.flatMap((k) =>
          moods.map((m) => (
            <svg key={k + m} viewBox="-110 -262 220 274" width={150} height={187} style={{ background: '#fffdf8', borderRadius: 8 }}>
              <Critter kind={k} mood={m} />
            </svg>
          )),
        )}
      </div>
    );
  }
  if (scene) {
    const modes = scene === 'day' ? [LOFI_DAY] : scene === 'night' ? [LOFI_NIGHT] : [LOFI_DAY, LOFI_NIGHT];
    return (
      <main className="min-h-screen bg-[#f4efe8] p-4">
        <div className="mx-auto grid max-w-[1400px] gap-4">
          {modes.map((d) => (
            <DirProvider key={d.id} dir={d}>
              <section>
                <h2 className="mb-1 text-sm font-semibold opacity-70">{d.name}</h2>
                <LofiRoom />
              </section>
            </DirProvider>
          ))}
        </div>
      </main>
    );
  }
  return (
    <main className="min-h-screen bg-[#f6f4ef] p-4">
      <div className={only ? '' : 'grid grid-cols-3 gap-4'}>
        {dirs.map((d) => (
          <Board key={d.id} dir={d} />
        ))}
      </div>
    </main>
  );
}
