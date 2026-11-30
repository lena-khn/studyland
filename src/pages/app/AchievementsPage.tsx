import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Download } from 'lucide-react';
import { ACHIEVEMENTS, AchievementBadge } from '@/game/achievements';
import { achievementContext } from '@/features/engine';
import { useGame } from '@/stores/game';
import { Button, Card, PageHeader, ProgressBar, Toggle } from '@/components/ui';
import { PointCoin, XpLeaf } from '@/components/brand';
import { NavIcon } from '@/components/illustrations';
import { levelProgress } from '@/game/config';
import { cn, downloadBlob } from '@/lib/utils';
import { SITE_URL } from '@/services/supabase';

async function achievementCard(id: string, title: string, desc: string, name: string | null) {
  const svg = document.querySelector<SVGSVGElement>(`[data-badge="${id}"] svg`);
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 560;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, '#dff3fb');
  g.addColorStop(1, '#fff9f0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1000, 560);
  // soft garden hill
  ctx.fillStyle = '#c9ebcb';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.quadraticCurveTo(300, 400, 620, 460);
  ctx.quadraticCurveTo(820, 495, 1000, 440);
  ctx.lineTo(1000, 560);
  ctx.lineTo(0, 560);
  ctx.fill();
  if (svg) {
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    await new Promise((r) => {
      img.onload = r;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml.includes('xmlns=') ? xml : xml.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'));
    });
    ctx.drawImage(img, 80, 120, 290, 290);
  }
  const D = '"Fredoka Variable", Fredoka, "Nunito Variable", Nunito, system-ui, sans-serif';
  const F = '"Nunito Variable", Nunito, system-ui, sans-serif';
  ctx.fillStyle = '#357f58';
  ctx.font = `800 28px ${F}`;
  ctx.fillText('Achievement unlocked', 400, 210);
  ctx.fillStyle = '#39473e';
  ctx.font = `600 56px ${D}`;
  ctx.fillText(title, 400, 280);
  ctx.font = `700 26px ${F}`;
  ctx.fillStyle = '#6b786f';
  ctx.fillText(desc.slice(0, 48), 400, 330);
  ctx.font = `600 28px ${D}`;
  ctx.fillStyle = '#357f58';
  ctx.fillText('StudyLand', 60, 525);
  ctx.font = `700 20px ${F}`;
  ctx.fillStyle = '#39473e';
  const r = `${name ? name + ' · ' : ''}${SITE_URL.replace(/^https?:\/\//, '')}`;
  ctx.fillText(r, 940 - ctx.measureText(r).width, 525);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
  if (blob) downloadBlob(blob, `studyland-${id}.png`);
}

export default function AchievementsPage() {
  const unlocked = useGame((s) => s.achievements);
  const xp = useGame((s) => s.wallet.xp);
  const name = useGame((s) => s.profile.displayName);
  const [withName, setWithName] = useState(false);
  const ctx = useMemo(() => achievementContext(), []);
  const lp = levelProgress(xp);
  const count = Object.keys(unlocked).length;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <PageHeader mascot={{ who: 'panda', prop: 'trophy' }}
        art={<NavIcon name="achievements" size={40} />}
        title="Achievements"
        subtitle="Little stars for every step. They’re yours forever — taking a break never resets them."
      />

      <div className="grid gap-4 md:grid-cols-[1.3fr_1fr]">
        <Card className="flex items-center gap-5 bg-butter/40 p-6">
          <div className="relative grid h-24 w-24 shrink-0 place-items-center rounded-full bg-card shadow-soft">
            <span className="font-display text-3xl font-semibold">{count}</span>
            <span className="absolute -bottom-2 rounded-full bg-[var(--sl-yellow-strong)] px-2.5 py-0.5 text-xs font-extrabold text-ink shadow-soft">of {ACHIEVEMENTS.length}</span>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl">Your badge collection</h2>
            <p className="text-sm text-muted">{count === 0 ? 'Your first badge is just one focus session away.' : 'A little progress is still progress — look how far you’ve come!'}</p>
            <ProgressBar className="mt-3" value={count / ACHIEVEMENTS.length} tone="butter" label="Achievements collected" />
          </div>
        </Card>
        <Card className="flex flex-col justify-center gap-2 p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-display text-xl font-semibold">
              <XpLeaf size={26} /> Level {lp.level}
            </span>
            <span className="text-sm font-bold text-muted">
              {lp.into}/{lp.needed} XP
            </span>
          </div>
          <ProgressBar value={lp.pct} tone="sage" label="Level progress" />
          <div className="mt-1 rounded-2xl bg-bg2 px-3 py-1">
            <Toggle checked={withName} onChange={setWithName} label="Name on shared cards" description="Include my name when I download a badge card." />
          </div>
        </Card>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ACHIEVEMENTS.map((a) => {
          const at = unlocked[a.id];
          const [v, target] = a.progress(ctx);
          return (
            <li key={a.id}>
              <Card className={cn('group flex h-full items-start gap-4 transition-all duration-200 hover:-translate-y-1 hover:shadow-lift', !at && 'bg-card/80')}>
                <div data-badge={a.id} className={cn('shrink-0 rounded-[1.4rem] p-1 transition-transform duration-300', at ? 'bg-butter/50 group-hover:-rotate-6 group-hover:scale-105' : 'bg-bg2')}>
                  <AchievementBadge id={a.id} unlocked={!!at} size={84} />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <h3 className="text-lg leading-tight">{a.title}</h3>
                  <p className="text-sm text-muted">{a.desc}</p>
                  {at ? (
                    <p className="w-fit rounded-full bg-mint px-2.5 py-0.5 text-xs font-extrabold text-leaf">Collected {format(at, 'MMM d, yyyy')}</p>
                  ) : (
                    <div className="flex items-center gap-2">
                      <ProgressBar value={Math.min(1, v / target)} tone="butter" label={`${a.title} progress`} />
                      <span className="shrink-0 text-xs font-extrabold text-muted">
                        {Math.min(v, target)}/{target}
                      </span>
                    </div>
                  )}
                  <div className="mt-auto flex items-center justify-between pt-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-butter/70 px-2 py-0.5 text-xs font-extrabold">
                      <PointCoin size={15} /> {a.points} bonus
                    </span>
                    {at && (
                      <Button size="sm" variant="secondary" onClick={() => achievementCard(a.id, a.title, a.desc, withName ? name : null)} aria-label={`Download ${a.title} card`}>
                        <Download size={15} /> Share card
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
