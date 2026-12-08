/**
 * The nine things your companion can do while you focus. Each one has its own
 * place (four cosy rooms, five outdoor spots) and a small piece of work that
 * grows with the session, so the scene itself is the progress indicator.
 */
import { BookOpen, CakeSlice, CookingPot, FishingHook, Hammer, NotebookPen, Palette, Spool, Sprout, type LucideIcon } from 'lucide-react';
import type { ActivityId } from '@/features/focus/activities';

export type SceneActivity = Exclude<ActivityId, 'decorating'>;
export type Place = 'study' | 'kitchen' | 'bakery' | 'parlour' | 'oak' | 'garden' | 'overlook' | 'clearing' | 'lake';

export interface ActivityDef {
  id: SceneActivity;
  label: string;
  place: Place;
  indoor: boolean;
  icon: LucideIcon;
  /** what the companion is doing, for the screen reader caption */
  busy: string;
  /** a few words when the piece is finished */
  done: string;
}

export const SCENE_ACTIVITIES: ActivityDef[] = [
  { id: 'studying', label: 'Studying', place: 'study', indoor: true, icon: NotebookPen, busy: 'taking careful notes', done: 'A page of tidy notes' },
  { id: 'reading', label: 'Reading', place: 'oak', indoor: false, icon: BookOpen, busy: 'reading under the old oak', done: 'Another book finished' },
  { id: 'gardening', label: 'Gardening', place: 'garden', indoor: false, icon: Sprout, busy: 'tending the garden bed', done: 'Everything bloomed' },
  { id: 'cooking', label: 'Cooking', place: 'kitchen', indoor: true, icon: CookingPot, busy: 'stirring a pot of soup', done: 'Soup is ready' },
  { id: 'baking', label: 'Baking', place: 'bakery', indoor: true, icon: CakeSlice, busy: 'baking a little cake', done: 'A cake, still warm' },
  { id: 'painting', label: 'Painting', place: 'overlook', indoor: false, icon: Palette, busy: 'painting the view', done: 'A painting of the valley' },
  { id: 'building', label: 'Building', place: 'clearing', indoor: false, icon: Hammer, busy: 'building a birdhouse', done: 'The birdhouse has a guest' },
  { id: 'knitting', label: 'Knitting', place: 'parlour', indoor: true, icon: Spool, busy: 'knitting by the fire', done: 'A warm striped scarf' },
  { id: 'fishing', label: 'Fishing', place: 'lake', indoor: false, icon: FishingHook, busy: 'fishing off the jetty', done: 'A big one!' },
];

export function sceneActivity(id: string | undefined): ActivityDef {
  const k = id === 'decorating' ? 'building' : id;
  return SCENE_ACTIVITIES.find((a) => a.id === k) ?? SCENE_ACTIVITIES[0];
}
