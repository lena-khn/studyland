/** Dev-only: every roof style, roof colour, wall material and decoration on the reference cottage. */
import { CATALOG } from '@/engine/catalog';
import { DEFAULT_MINI, MiniHouse } from '@/assets/miniHouse';

export default function RoofLab() {
  const roofs = CATALOG.filter((i) => i.category === 'roof' && !i.retired && i.id !== 'roof-flat');
  const facades = CATALOG.filter((i) => i.category === 'facade');
  const all = CATALOG.filter((i) => i.category === 'exdecor').map((i) => i.id);
  return (
    <div className="grid gap-6 bg-[#eef3e6] p-6">
      <h1 className="text-2xl font-black">Roof styles</h1>
      <div className="grid grid-cols-2 gap-4">
        {roofs.map((r) => (
          <figure key={r.id} className="rounded-2xl bg-white p-2">
            <MiniHouse spec={{ ...DEFAULT_MINI, roof: r.id }} className="h-[34rem] w-full" />
            <figcaption className="text-center text-sm font-bold">{r.name}</figcaption>
          </figure>
        ))}
      </div>
      <h1 className="text-2xl font-black">Wall materials × paint, sage roof colour, all decorations</h1>
      <div className="grid grid-cols-2 gap-4">
        {facades.map((f, i) => (
          <figure key={f.id} className="rounded-2xl bg-white p-2">
            <MiniHouse
              spec={{
                exterior: { paint: ['paint-cream', 'paint-mint', 'paint-pink', 'paint-sky', 'paint-cream', 'paint-peach', 'paint-lav'][i], facade: f.id, roofColor: 'roofc-sage', decor: all },
                roof: roofs[i % roofs.length].id,
                door: { id: 'door-wood', color: 3 },
                window: { id: 'window-square', color: 3 },
              }}
              className="h-[34rem] w-full"
            />
            <figcaption className="text-center text-sm font-bold">{f.name}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
