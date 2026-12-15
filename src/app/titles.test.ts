import { expect, it } from 'vitest';
import { pageTitle } from './titles';

it('gives every page its own tab title', () => {
  expect(pageTitle('/')).toMatch(/^StudyLand —/);
  expect(pageTitle('/app/')).toBe('My Land · StudyLand');
  expect(pageTitle('/app/community/friends')).toBe('Friends · StudyLand');
  expect(pageTitle('/app/settings/subscription')).toBe('Subscription · StudyLand');
  expect(pageTitle('/app/plushies')).toBe('StudyLand');
});
