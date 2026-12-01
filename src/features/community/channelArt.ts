import type { NavIconName } from '@/components/illustrations';

/** Illustrated badge for each community channel (by slug); unknown channels get the community bubble. */
const ART: Record<string, NavIconName> = {
  announcements: 'bell',
  general: 'community',
  motivation: 'companion',
  'study-tips': 'focus',
  'academic-help': 'planner',
  'house-showcase': 'home',
  'decoration-ideas': 'build',
  achievements: 'achievements',
  books: 'stats',
  challenges: 'showcase',
  suggestions: 'more',
  'study-together': 'friends',
  'garden-inspiration': 'achievements',
  events: 'planner',
};

export const channelIcon = (slug: string): NavIconName => ART[slug] ?? 'community';
