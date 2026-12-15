/**
 * Whose data is on this device.
 *
 * Progress is kept locally so StudyLand works offline and for guests. That means a second person signing
 * in on the same browser would find the first person's planner and house waiting, and sync would copy them
 * into the new account. So the device remembers which account the local data belongs to, and clears it
 * before anyone else's is loaded. A guest's data has no owner and can still be brought into a new account.
 */
import { useGame } from '@/stores/game';
import { usePlan } from '@/stores/plan';
import { useTimer } from '@/stores/timer';

const KEY = 'sl-owner';
const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

/** Call before anything local is read or pushed for `userId`. Returns true if someone else's data was cleared. */
export function claimDevice(userId: string): boolean {
  const before = read();
  const other = !!before && before !== userId;
  if (other) {
    useGame.getState().resetAll();
    usePlan.getState().importState({ tasks: [], subjects: [], events: [], notes: [] });
    useTimer.setState({ active: null, history: [], summary: null, cycle: 0, label: '', subjectId: null, taskId: null });
  }
  try {
    localStorage.setItem(KEY, userId);
  } catch {
    /* private mode: local data doesn't outlive the tab either */
  }
  return other;
}
