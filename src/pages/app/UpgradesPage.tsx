import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, Hammer, Lock, Paintbrush } from 'lucide-react';
import { CATALOG, getItem } from '@/engine/catalog';
import { HouseScene } from '@/engine/HouseScene';
import { meetsRequirement, useGame } from '@/stores/game';
import { Button, Card, Modal, PageHeader, Pill } from '@/components/ui';
import { Link } from 'react-router-dom';
import { PointCoin } from '@/components/brand';
import { ItemThumb } from '@/assets/registry';
import { levelFromXp } from '@/game/config';
import { cn } from '@/lib/utils';

export default function UpgradesPage() {
  const house = useGame((s) => s.house);
  const owned = useGame((s) => s.owned);
  const wallet = useGame((s) => s.wallet);
  const buy = useGame((s) => s.buy);
  const setPaint = useGame((s) => s.setPaint);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const upgrades = CATALOG.filter((i) => i.category === 'upgrade' && !i.retired);
  const paints = CATALOG.filter((i) => i.category === 'paint');
  const lvl = levelFromXp(wallet.xp);
  const c = confirm ? getItem(confirm) : undefined;
  const preview = c?.id.startsWith('land-') ? { ...house, land: Number(c.id.split('-')[1]) } : house;

  const doBuy = () => {
    if (!c) return;
    setBuilding(true);
    window.setTimeout(() => {
      const r = buy(c.id);
      setBuilding(false);
      setConfirm(null);
      setMsg(r.ok ? `${c.name} complete!` : r.reason ?? 'Could not purchase');
    }, 1600);
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <PageHeader
        mascot={{ who: 'llama', prop: 'gear' }}
        art={<Hammer size={26} className="text-[#b98458]" />}
        title="Construction Office"
        subtitle="Unlock new storeys and repaint your house. New land is bought block by block in Build mode."
        actions={
          <Link to="/app/build?tool=land">
            <Button variant="secondary" size="sm">
              Grow land <ArrowRight size={15} />
            </Button>
          </Link>
        }
      />
      {msg && (
        <p className="anim-rise rounded-2xl bg-mint px-4 py-2 font-bold shadow-soft" role="status">
          {msg}
        </p>
      )}
      <section>
        <h2 className="sl-hud mb-3 flex w-fit items-center gap-2 rounded-full px-4 py-1.5 text-lg">Construction permits</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {upgrades.map((u) => {
            const have = !!owned[u.id];
            const req = meetsRequirement(u.id, owned, wallet.xp);
            return (
              <Card key={u.id} className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                  <ItemThumb itemId={u.id} size={64} />
                  <div>
                    <h3>{u.name}</h3>
                    <p className="text-sm text-muted">{u.blurb ?? 'More room for your dreams.'}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {u.requires?.level && <Pill tone={lvl >= u.requires.level ? 'sage' : 'neutral'}>Level {u.requires.level}</Pill>}
                  {u.requires?.upgrade && <Pill tone={owned[u.requires.upgrade] ? 'sage' : 'neutral'}>Needs {getItem(u.requires.upgrade)?.name}</Pill>}
                </div>
                <div className="mt-auto flex items-center justify-between">
                  <span className="flex items-center gap-1 font-extrabold">
                    <PointCoin size={18} /> {u.price}
                  </span>
                  {have ? (
                    <Pill tone="sage">
                      <Check size={12} /> Done
                    </Pill>
                  ) : req.ok ? (
                    <Button size="sm" onClick={() => setConfirm(u.id)}>
                      Preview
                    </Button>
                  ) : (
                    <span className="flex items-center gap-1 text-xs font-bold text-muted">
                      <Lock size={12} /> {req.reason}
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </section>
      <section>
        <h2 className="sl-hud mb-3 flex w-fit items-center gap-2 rounded-full px-4 py-1.5 text-lg"><Paintbrush size={18} /> Exterior paint</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {paints.map((p) => {
            const have = !!owned[p.id];
            const current = house.paint === p.id;
            return (
              <Card key={p.id} className={cn('flex flex-col items-center gap-2 p-3 text-center', current && 'border-rose')}>
                <ItemThumb itemId={p.id} size={70} />
                <span className="text-sm font-bold">{p.name.replace(' Exterior', '')}</span>
                {current ? (
                  <Pill tone="pink">Current</Pill>
                ) : have ? (
                  <Button size="sm" variant="secondary" onClick={() => setPaint(p.id)}>
                    Apply
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={wallet.points < p.price}
                    onClick={() => {
                      const r = buy(p.id);
                      if (r.ok) setPaint(p.id);
                      setMsg(r.ok ? `${p.name} applied!` : r.reason ?? '');
                    }}
                  >
                    <PointCoin size={14} /> {p.price}
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-muted">Paint colors the outside faces of your walls. Wallpaper inside is chosen per wall in Build mode.</p>
      </section>

      <Modal open={!!c} onClose={() => !building && setConfirm(null)} title={c?.name ?? ''} wide>
        {c && (
          <div className="flex flex-col gap-4">
            <div className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
              <figure className="rounded-2xl bg-sky/50 p-2">
                <HouseScene house={house} view="exterior" fit="land" interactive={false} className="h-52 w-full" />
                <figcaption className="text-center text-sm font-bold">Now · {house.land}×{house.land}</figcaption>
              </figure>
              <ArrowRight className="mx-auto hidden md:block" />
              <figure className="relative rounded-2xl bg-sage/50 p-2">
                <HouseScene house={preview} view="exterior" fit="land" interactive={false} className="h-52 w-full" />
                <figcaption className="text-center text-sm font-bold">
                  After{c.id.startsWith('land-') ? ` · ${preview.land}×${preview.land}` : ` · ${c.id === 'permit-floor-2' ? '2' : '3'} storeys allowed`}
                </figcaption>
                {building && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 grid place-items-center rounded-2xl bg-card/70">
                    <div className="flex flex-col items-center gap-2 font-extrabold">
                      <Hammer size={42} className="anim-hammer text-rose" />
                      Building…
                      <div className="h-2 w-40 overflow-hidden rounded-full bg-ink/10">
                        <motion.div className="h-full bg-rose" initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 1.5 }} />
                      </div>
                    </div>
                  </motion.div>
                )}
              </figure>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-lg font-black">
                <PointCoin /> {c.price} <span className="text-sm font-bold text-muted">· you have {wallet.points}</span>
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setConfirm(null)} disabled={building}>
                  Not now
                </Button>
                <Button onClick={doBuy} disabled={building || wallet.points < c.price}>
                  <Hammer size={16} /> Confirm & build
                </Button>
              </div>
            </div>
            {wallet.points < c.price && <p className="text-sm text-muted">You need {c.price - wallet.points} more points. A few focus sessions and you’re there!</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
