import { useEffect } from 'react';
import { markSettled } from './boot';

export { BootLoader } from './BootLoader';
export { SceneLoader } from './SceneLoader';
export { PandaBadge } from './PandaBadge';
export { startBoot, bootFail, onRevealed, isRevealed, type Prepare } from './boot';

/**
 * Render inside a Suspense boundary: its effect only runs once that boundary
 * commits real content, which is how the boot knows the first page has painted.
 */
export function BootSettled({ when = true }: { when?: boolean }) {
  useEffect(() => {
    if (when) markSettled();
  }, [when]);
  return null;
}
