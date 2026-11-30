import { describe, expect, it } from 'vitest';
import { checkCommunityText, cleanText, isValidUsername } from './sanitize';

describe('community text checks', () => {
  it('allows friendly messages', () => expect(checkCommunityText('Good luck on your exams everyone!')).toBeNull());
  it('blocks emails, phones, links and handles', () => {
    expect(checkCommunityText('mail me at kid@example.com')).toBe('contact');
    expect(checkCommunityText('call 555 123 4567 8')).toBe('contact');
    expect(checkCommunityText('add me on snapchat')).toBe('contact');
    expect(checkCommunityText('see https://example.com')).toBe('link');
  });
  it('strips control characters and limits length', () => {
    expect(cleanText('hi\u0007 there', 5)).toBe('hi th');
  });
  it('validates usernames', () => {
    expect(isValidUsername('cozy_bear')).toBe(true);
    expect(isValidUsername('No Spaces')).toBe(false);
  });
});
