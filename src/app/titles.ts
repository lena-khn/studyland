const HOME = 'StudyLand — build your little world, one study session at a time';

/** Most specific first. */
const TITLES: Array<[prefix: string, title: string]> = [
  ['/pricing', 'Pricing'],
  ['/login', 'Log in'],
  ['/signup', 'Create your account'],
  ['/forgot', 'Reset your password'],
  ['/reset', 'Choose a new password'],
  ['/onboarding', 'Welcome'],
  ['/visit', 'Visit a home'],
  ['/join', 'Join a study room'],
  ['/app/build', 'Build'],
  ['/app/upgrades', 'Upgrades'],
  ['/app/exterior', 'Exterior'],
  ['/app/town', 'Town'],
  ['/app/focus', 'Focus'],
  ['/app/study', 'Study room'],
  ['/app/community', 'Friends'],
  ['/app/shop', 'Shop'],
  ['/app/inventory', 'Storage'],
  ['/app/companions', 'Companions'],
  ['/app/avatar', 'Avatar studio'],
  ['/app/planner', 'Planner'],
  ['/app/achievements', 'Badges'],
  ['/app/stats', 'Progress'],
  ['/app/notifications', 'Notifications'],
  ['/app/profile', 'Profile'],
  ['/app/settings/subscription', 'Subscription'],
  ['/app/settings', 'Settings'],
  ['/app/plus', 'Plus'],
];

export function pageTitle(path: string): string {
  if (path === '/') return HOME;
  if (/^\/app\/?$/.test(path)) return 'My Land · StudyLand';
  const hit = TITLES.find(([p]) => path === p || path.startsWith(`${p}/`));
  return hit ? `${hit[1]} · StudyLand` : 'StudyLand';
}
