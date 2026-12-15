import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Download, Hourglass } from 'lucide-react';
import { ACHIEVEMENTS, AchievementBadge } from '@/game/achievements';
import { achievementContext } from '@/features/engine';
import { useGame } from '@/stores/game';
import { PageHeader, ProgressBar, ProgressRing, Toggle } from '@/components/ui';
import { PointCoin } from '@/components/brand';
import { NavIcon } from '@/components/illustrations';
import { formatStudyTime, studyProgress } from '@/game/config';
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
  const D = '"Bricolage Grotesque Variable", "Figtree Variable", system-ui, sans-serif';
  const F = '"Figtree Variable", system-ui, sans-serif';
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
  const studyMin = useGame((s) => s.wallet.studyMin);
  const name = useGame((s) => s.profile.displayName);
  const [withName, setWithName] = useState(false);
  const ctx = useMemo(() => achievementContext(), []);
  const sp = studyProgress(studyMin);
  const count = Object.keys(unlocked).length;
  const all = ACHIEVEMENTS.map((a) => {
    const [v, target] = a.progress(ctx);
    return { a, at: unlocked[a.id], v, target, pct: target ? Math.min(1, v / target) : 0 };
  });
  // Collected: newest first. Still growing: the closest ones first, so the next win is always in view.
  const collected = all.filter((x) => x.at).sort((x, y) => (y.at ?? 0) - (x.at ?? 0));
  const growing = all.filter((x) => !x.at).sort((x, y) => y.pct - x.pct);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageHeader mascot={{ who: 'panda', prop: 'trophy' }} art={<NavIcon name="achievements" size={40} />} title="Badges" subtitle="Little stars for every step — breaks never reset them." />

      {/* Reflective moment: one big number, your hours studied, and the shelf of things you've earned. */}
      <section className="sl-surface overflow-hidden rounded-sheet" aria-labelledby="shelf-title">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4 px-5 pb-2 pt-5 md:px-7">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-[3.4rem] font-semibold leading-none text-[#d99a1e] [text-shadow:0_2px_0_#fff3c4]">{count}</span>
            <span className="font-display text-xl font-semibold text-muted">/ {ACHIEVEMENTS.length}</span>
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="shelf-title" className="text-xl leading-tight">
              Your trophy shelf
            </h2>
            <p className="text-sm text-muted">{count === 0 ? 'Your first badge is just one focus session away.' : count === ACHIEVEMENTS.length ? 'Every badge collected. What a journey!' : 'A little progress is still progress — look how far you’ve come.'}</p>
          </div>
          <div className="flex w-full max-w-[19rem] flex-col gap-1.5">
            <span className="flex items-center justify-between font-display text-base font-semibold">
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Hourglass size={18} /> {formatStudyTime(studyMin)} studied
              </span>
              <span className="whitespace-nowrap text-xs font-bold text-muted">next unlock at {sp.nextHours} h</span>
            </span>
            <ProgressBar value={sp.pct} tone="sage" label="Progress toward the next unlock" />
          </div>
        </div>
        <div className="sl-shop-wall px-3 pt-4 md:px-6">
          {collected.length === 0 ? (
            <div className="sl-shelves grid grid-cols-3 sm:grid-cols-5" aria-label="Empty trophy shelf">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex flex-col items-center">
                  <div className="mt-[1.4rem] grid h-[5.6rem] w-[5.6rem] place-items-center rounded-full border-[3px] border-dashed border-[#d9bf95] text-2xl text-[#d9bf95]" aria-hidden>
                    ?
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <ul className="sl-shelves grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
              {collected.map(({ a, at }) => (
                <li key={a.id} className="group flex flex-col items-center">
                  <div data-badge={a.id} className="relative mt-1 transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:-rotate-6">
                    <span aria-hidden className="absolute inset-2 rounded-full bg-[#ffe08a] opacity-60 blur-xl" />
                    <span className="relative block">
                      <AchievementBadge id={a.id} unlocked size={104} />
                    </span>
                  </div>
                  <span className="mt-[1.1rem] max-w-[10rem] text-center font-display text-small font-semibold leading-tight">{a.title}</span>
                  <span className="text-[11px] font-bold text-muted">{at ? format(at, 'MMM d, yyyy') : ''}</span>
                  <button onClick={() => achievementCard(a.id, a.title, a.desc, withName ? name : null)} className="mt-0.5 flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold text-leaf opacity-70 transition-opacity hover:bg-ink/[0.05] hover:opacity-100 focus-visible:opacity-100" aria-label={`Download ${a.title} card`}>
                    <Download size={12} /> Card
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {growing.length > 0 && (
        <section aria-labelledby="growing-title">
          <h2 id="growing-title" className="mb-3 w-fit rounded-full bg-card/95 px-3 py-1 text-lg shadow-[var(--sl-surface-ring)]">
            Still growing
          </h2>
          {/* One region, no card per badge: the ring around each badge *is* its progress (closure). */}
          <ul className="sl-surface grid grid-cols-2 gap-x-3 gap-y-6 rounded-sheet p-5 sm:grid-cols-3 md:p-6 lg:grid-cols-4 xl:grid-cols-6">
            {growing.map(({ a, v, target, pct }) => (
              <li key={a.id} className="group flex flex-col items-center text-center" data-badge={a.id}>
                <div className="transition-transform duration-300 ease-out group-hover:-translate-y-0.5">
                  <ProgressRing value={pct} size={96} stroke={6} color="var(--sl-yellow-strong)">
                    <span className={cn('transition-[filter,opacity] duration-300', pct > 0 ? 'opacity-90' : 'opacity-70 grayscale')}>
                      <AchievementBadge id={a.id} unlocked={false} size={74} />
                    </span>
                  </ProgressRing>
                </div>
                <span className="mt-2 font-display text-small font-semibold leading-tight">{a.title}</span>
                <span className="mt-0.5 line-clamp-2 text-xs text-muted">{a.desc}</span>
                <span className="mt-1.5 flex items-center gap-1.5 text-[11px] font-extrabold text-muted">
                  <span className="tabular-nums">
                    {Math.min(v, target)}/{target}
                  </span>
                  <span aria-hidden>·</span>
                  <span className="flex items-center gap-0.5">
                    <PointCoin size={12} /> +{a.points}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Advanced, rarely changed: tucked at the bottom. */}
      {count > 0 && (
        <div className="sl-surface mx-auto w-full max-w-md rounded-card px-4 py-1">
          <Toggle checked={withName} onChange={setWithName} label="Name on shared cards" description="Include my name when I download a badge card." />
        </div>
      )}
    </div>
  );
}
