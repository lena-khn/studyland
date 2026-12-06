import { cn } from './utils';
import { test, expect } from 'vitest';
test('tokens merge', () => {
  expect(cn('text-ink text-lead')).toBe('text-ink text-lead');
  expect(cn('text-small text-lead')).toBe('text-lead');
  expect(cn('rounded-card rounded-sheet')).toBe('rounded-sheet');
  expect(cn('bg-accent bg-card')).toBe('bg-card');
});
