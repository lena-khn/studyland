/**
 * Development-only gallery of the in-app scene loaders (src/features/loading).
 * The full first-load short can be held open with `?loader=hold` on any route.
 */
import { SceneLoader, type SceneKind } from '@/features/loading';

const KINDS: SceneKind[] = ['land', 'town', 'focus', 'room', 'page'];

export default function LoaderLab() {
  return (
    <div className="sl-paper min-h-dvh p-6">
      <h1 className="mb-1 text-2xl">Scene loaders</h1>
      <p className="mb-6 text-sm text-muted">Shown inside the app layout while a page downloads. Add <code>?loader=hold</code> to any URL to inspect the first-load short.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {KINDS.map((k) => (
          <div key={k} className="overflow-hidden rounded-card bg-[#fbf3e6] shadow-soft">
            <div className="px-4 pt-3 text-xs font-bold uppercase tracking-wide text-muted">{k}</div>
            <SceneLoader kind={k} compact delay={0} />
          </div>
        ))}
      </div>
    </div>
  );
}
