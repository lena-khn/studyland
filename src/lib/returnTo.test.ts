import { describe, expect, it } from 'vitest';
import { checkoutPath, safeNext } from './returnTo';

describe('safeNext', () => {
  it('keeps same-site paths', () => {
    expect(safeNext('/app/plus?checkout=plus-yearly')).toBe('/app/plus?checkout=plus-yearly');
    expect(safeNext(checkoutPath('plus-monthly'))).toBe('/app/plus?checkout=plus-monthly');
  });
  it('refuses anything that could leave the site or loop through auth', () => {
    for (const bad of ['https://evil.test', '//evil.test', '/\\evil.test', 'app/plus', '/login', '/signup', '/auth/callback', 42, null, '/' + 'a'.repeat(300)]) {
      expect(safeNext(bad)).toBeNull();
    }
  });
});
