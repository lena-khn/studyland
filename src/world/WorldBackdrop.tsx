/**
 * Full-screen StudyLand landscape for stand-alone screens (sign in, 404,
 * maintenance) so they feel like corners of the same world as onboarding.
 * Follows the local time of day and respects reduced motion.
 */
import type { ReactNode } from 'react';
import { WorldScene, zoneIndex, type ZoneId } from '@/world/WorldScene';
import { SKY_FOR, useDayPhase } from '@/world/daynight';
import { useSettings } from '@/stores/settings';
import { usePrefersReducedMotion } from '@/lib/hooks';

export function WorldBackdrop({ zone = 'meadow', children }: { zone?: ZoneId; children: ReactNode }) {
  const reduced = usePrefersReducedMotion(useSettings((s) => s.reducedMotion));
  const phase = SKY_FOR[useDayPhase('town')];
  return (
    <div className="relative min-h-dvh" data-sky={phase}>
      <WorldScene zone={zoneIndex(zone)} phase={phase} land={0.5} reduced={reduced} className="fixed inset-0" />
      <div className="relative z-10 grid min-h-dvh place-items-center p-4">{children}</div>
    </div>
  );
}
