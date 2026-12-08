/** Dev-only gallery of the StudyLand design system (route /dev/ui). Every component, every state. */
import { useState, type ReactNode } from 'react';
import { Bell, Copy, Eraser, Hand, Heart, Home, MoreHorizontal, Paintbrush, Pencil, Redo2, RotateCw, Settings2, Share2, Trash2, Undo2 } from 'lucide-react';
import {
  Button,
  Checkbox,
  Confirm,
  ContextMenu,
  Currency,
  Dots,
  EmptyState,
  Field,
  Input,
  Kbd,
  Menu,
  Modal,
  Notice,
  Pill,
  Popover,
  ProgressBar,
  SearchField,
  Select,
  Skeleton,
  Slider,
  Tabs,
  Textarea,
  Toggle,
  Toolbar,
  Tooltip,
} from '@/components/ui';

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="sl-surface p-6">
      <h2 className="sl-label text-title">{title}</h2>
      {note && <p className="mt-1 max-w-2xl text-sm text-muted">{note}</p>}
      <div className="mt-5 flex flex-wrap items-start gap-4">{children}</div>
    </section>
  );
}

const SWATCHES = [
  ['bg', '--sl-bg'],
  ['card', '--sl-card'],
  ['ink', '--sl-ink'],
  ['accent', '--sl-accent'],
  ['mint', '--sl-mint'],
  ['butter', '--sl-yellow'],
  ['honey', '--sl-yellow-strong'],
  ['pink', '--sl-pink'],
  ['sky', '--sl-sky'],
  ['orange', '--sl-pop-orange'],
  ['peri', '--sl-pop-peri'],
  ['pop pink', '--sl-pop-pink'],
  ['tomato', '--sl-pop-tomato'],
  ['lime', '--sl-pop-lime'],
];

export default function UiGallery() {
  const [tab, setTab] = useState<'land' | 'town' | 'focus' | 'together'>('focus');
  const [on, setOn] = useState(true);
  const [check, setCheck] = useState(true);
  const [check2, setCheck2] = useState(false);
  const [vol, setVol] = useState(0.6);
  const [q, setQ] = useState('');
  const [modal, setModal] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [tool, setTool] = useState<'brush' | 'erase' | 'hand'>('brush');
  const [dark, setDark] = useState(false);
  const [log, setLog] = useState('—');

  return (
    <div className={dark ? 'dark' : undefined}>
      <main className="sl-paper min-h-screen px-5 py-10 text-ink md:px-10">
        <div className="mx-auto flex max-w-5xl flex-col gap-6">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="sl-label text-sm text-muted">studyland · design system</p>
              <h1 className="text-hero leading-none">components</h1>
            </div>
            <Toggle checked={dark} onChange={setDark} label="Evening garden (dark)" />
          </header>

          <Section title="colour" note="Cream paper and ink carry the UI. Sage is the brand accent; pop colours appear only as small flat fields (tags, stickers, highlights).">
            {SWATCHES.map(([n, v]) => (
              <div key={n} className="flex w-20 flex-col items-center gap-1.5 text-center text-xs font-semibold">
                <span className="h-12 w-12 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]" style={{ background: `var(${v})` }} />
                {n}
              </div>
            ))}
          </Section>

          <Section title="type" note="Bricolage Grotesque for titles, numbers and heavy lowercase labels; Figtree for reading.">
            <div className="flex flex-col gap-2">
              <h3 className="text-hero leading-none">a cozy little world</h3>
              <h3 className="text-display">study with friends</h3>
              <h3 className="text-title">your land is growing</h3>
              <p className="sl-label text-lead">heavy lowercase label</p>
              <p className="max-w-prose text-small text-muted">Body copy stays in Figtree at a comfortable size, with muted ink for secondary text. It never goes lowercase.</p>
            </div>
          </Section>

          <Section title="buttons" note="Primary is the ink pill. Hover lifts with a small tilt; press squashes. Every size ≥ 36px.">
            <Button>start focus</Button>
            <Button variant="secondary">invite a friend</Button>
            <Button variant="ghost">skip</Button>
            <Button variant="leaf">plant seeds</Button>
            <Button variant="sun">claim reward</Button>
            <Button variant="soft">later</Button>
            <Button variant="danger">remove</Button>
            <Button loading>saving</Button>
            <Button disabled>disabled</Button>
            <Button size="sm">small</Button>
            <Button size="lg">large</Button>
            <Button size="icon" variant="secondary" aria-label="Settings">
              <Settings2 size={18} />
            </Button>
            <Button variant="soft" aria-pressed>
              pressed
            </Button>
          </Section>

          <Section title="tabs" note="The selected tab wears a tilted ink outline that slides between items. Arrow keys move it.">
            <Tabs label="Place" value={tab} onChange={setTab} tabs={[{ id: 'land', label: 'my land' }, { id: 'town', label: 'town' }, { id: 'focus', label: 'focus' }, { id: 'together', label: 'together' }]} />
          </Section>

          <Section title="inputs">
            <div className="grid w-full gap-4 sm:grid-cols-2">
              <Field label="Display name" hint="Shown to friends and in study rooms.">
                {(id, d) => <Input id={id} aria-describedby={d} placeholder="Juniper" />}
              </Field>
              <Field label="Room code" error="That code doesn't match any room.">
                {(id, d) => <Input id={id} aria-describedby={d} aria-invalid defaultValue="ABCD" />}
              </Field>
              <Field label="Long break">
                {(id) => (
                  <Select id={id} defaultValue="4">
                    <option value="3">every 3 sessions</option>
                    <option value="4">every 4 sessions</option>
                  </Select>
                )}
              </Field>
              <Field label="Disabled">{(id) => <Input id={id} disabled placeholder="can't touch this" />}</Field>
              <SearchField label="Search furniture" value={q} onChange={setQ} className="sm:col-span-2" placeholder="search the shop…" />
              <Field label="Note" className="sm:col-span-2">
                {(id) => <Textarea id={id} placeholder="what are you working on?" />}
              </Field>
            </div>
          </Section>

          <Section title="choices">
            <div className="flex w-full max-w-md flex-col gap-1">
              <Toggle checked={on} onChange={setOn} label="Ambient sounds" description="Rain, birds and a crackling fire." />
              <Toggle checked={false} onChange={() => undefined} label="Disabled switch" disabled />
              <div className="mt-2 flex flex-col gap-3">
                <Checkbox checked={check} onChange={setCheck} label="Ask before spending points" />
                <Checkbox checked={check2} onChange={setCheck2} label="Friends' houses only" description="Hide public showcases." />
                <Checkbox checked={false} onChange={() => undefined} label="Disabled" disabled />
              </div>
              <label className="mt-3 text-sm font-bold">Volume</label>
              <Slider label="Volume" value={vol} onChange={setVol} />
            </div>
          </Section>

          <Section title="floating" note="Popover, menu, context menu and tooltip share one surface and grow out of their trigger.">
            <Popover label="Session settings" trigger={(p) => <Button variant="secondary" {...p}>popover</Button>}>
              {(close) => (
                <div className="flex flex-col gap-3">
                  <Toggle checked={on} onChange={setOn} label="Auto-start breaks" />
                  <Button size="sm" onClick={close}>
                    done
                  </Button>
                </div>
              )}
            </Popover>
            <Menu
              label="Item actions"
              trigger={(p) => (
                <Button variant="secondary" size="icon" aria-label="More actions" {...p}>
                  <MoreHorizontal size={18} />
                </Button>
              )}
              items={[
                { id: 'edit', label: 'Rename', icon: <Pencil />, hint: 'R', onSelect: () => setLog('rename') },
                { id: 'dup', label: 'Duplicate', icon: <Copy />, onSelect: () => setLog('duplicate') },
                { id: 'share', label: 'Share', icon: <Share2 />, onSelect: () => setLog('share'), disabled: true },
                { id: 'del', label: 'Put away', icon: <Trash2 />, danger: true, divider: true, onSelect: () => setLog('put away') },
              ]}
            />
            <Tooltip content="notifications">
              <Button variant="soft" size="icon" aria-label="Notifications">
                <Bell size={18} />
              </Button>
            </Tooltip>
            <ContextMenu label="Furniture" items={[{ id: 'rot', label: 'Rotate', icon: <RotateCw />, onSelect: () => setLog('rotate') }, { id: 'fav', label: 'Favourite', icon: <Heart />, onSelect: () => setLog('favourite') }]}>
              <div className="grid h-24 w-56 place-items-center rounded-tile border-2 border-dashed border-ink/20 text-sm text-muted">right-click me</div>
            </ContextMenu>
            <p className="text-sm text-muted">last action: {log}</p>
          </Section>

          <Section title="toolbar" note="The floating ink bar used by builders and editors. Arrow keys move between tools.">
            <Toolbar label="Build tools">
              <Toolbar.Button label="Brush" pressed={tool === 'brush'} onClick={() => setTool('brush')}>
                <Paintbrush size={18} />
              </Toolbar.Button>
              <Toolbar.Button label="Eraser" pressed={tool === 'erase'} onClick={() => setTool('erase')}>
                <Eraser size={18} />
              </Toolbar.Button>
              <Toolbar.Button label="Move" pressed={tool === 'hand'} onClick={() => setTool('hand')}>
                <Hand size={18} />
              </Toolbar.Button>
              <Toolbar.Divider />
              <Toolbar.Button label="Undo" onClick={() => undefined}>
                <Undo2 size={18} />
              </Toolbar.Button>
              <Toolbar.Button label="Redo" onClick={() => undefined} disabled>
                <Redo2 size={18} />
              </Toolbar.Button>
            </Toolbar>
          </Section>

          <Section title="status">
            <div className="flex w-full flex-col gap-4">
              <div className="flex flex-wrap gap-2">
                <Pill>neutral</Pill>
                <Pill tone="sage">growing</Pill>
                <Pill tone="butter">new</Pill>
                <Pill tone="pink">gift</Pill>
                <Pill tone="lav">rare</Pill>
                <Pill tone="ink">live</Pill>
                <Pill tone="orange">sale</Pill>
                <Pill tone="peri">event</Pill>
                <Pill tone="danger">blocked</Pill>
              </div>
              <div className="flex flex-wrap items-center gap-5">
                <Currency amount={1280} />
                <Currency amount={40} delta />
                <Currency amount={-120} delta size="sm" />
                <span className="text-sm">
                  press <Kbd>H</Kbd> to hide, <Kbd>Esc</Kbd> to close
                </span>
                <Dots className="text-muted" />
              </div>
              <ProgressBar value={0.62} label="Daily goal" tone="ink" />
              <ProgressBar value={0.3} label="Level" tone="butter" />
              <Notice tone="success" title="Room saved">Your friends can visit now.</Notice>
              <Notice tone="warn" title="You're offline" action={<Button size="sm" variant="secondary">retry</Button>}>
                Changes are kept on this device until you reconnect.
              </Notice>
              <Notice tone="danger" title="Couldn't send message">Check your connection and try again.</Notice>
              <div className="flex items-center gap-3">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-3 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
            </div>
          </Section>

          <Section title="dialogs">
            <Button variant="secondary" onClick={() => setModal(true)}>
              open modal
            </Button>
            <Button variant="danger" onClick={() => setConfirm(true)}>
              confirm
            </Button>
            <Modal
              open={modal}
              onClose={() => setModal(false)}
              title="Visit Juniper's land"
              footer={
                <>
                  <Button variant="secondary" onClick={() => setModal(false)}>
                    not now
                  </Button>
                  <Button onClick={() => setModal(false)}>
                    <Home size={16} /> visit
                  </Button>
                </>
              }
            >
              <p className="text-muted">They just finished a 50-minute focus session and planted a pear tree.</p>
            </Modal>
            <Confirm open={confirm} onClose={() => setConfirm(false)} onConfirm={() => setLog('removed')} danger title="Remove this lamp?" body="It goes back to your inventory. You can place it again anytime." confirmLabel="Remove" />
          </Section>

          <EmptyState title="Nothing planted yet" body="Finish a focus session to earn your first seeds." action={<Button>start focus</Button>} />
        </div>
      </main>
    </div>
  );
}
