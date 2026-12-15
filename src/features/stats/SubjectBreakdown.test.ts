import { describe, expect, it } from 'vitest';
import { groupBySubject } from './SubjectBreakdown';

const min = 60_000;
const subjects = [
  { id: 'bio', name: 'Biology', color: '#b9d8b5' },
  { id: 'his', name: 'History', color: '#f5b9cc' },
];

describe('groupBySubject', () => {
  it('sums minutes per subject in range, counts only 10+ min sessions, and puts "No subject" last', () => {
    const now = Date.now();
    const rows = groupBySubject(
      [
        { kind: 'focus', durationMs: 25 * min, endedAt: now - 1000, subjectId: 'his' },
        { kind: 'focus', durationMs: 5 * min, endedAt: now - 2000, subjectId: 'his' },
        { kind: 'focus', durationMs: 50 * min, endedAt: now - 3000, subjectId: null },
        { kind: 'focus', durationMs: 20 * min, endedAt: now - 4000, subjectId: 'bio' },
        { kind: 'focus', durationMs: 90 * min, endedAt: now - 40 * 86_400_000, subjectId: 'bio' },
        { kind: 'break', durationMs: 5 * min, endedAt: now - 500, subjectId: 'bio' },
      ],
      subjects,
      now - 30 * 86_400_000,
    );
    expect(rows.map((r) => [r.name, Math.round(r.minutes), r.sessions])).toEqual([
      ['History', 30, 1],
      ['Biology', 20, 1],
      ['No subject', 50, 1],
    ]);
  });

  it('treats a deleted subject as "No subject"', () => {
    const rows = groupBySubject([{ kind: 'focus', durationMs: 15 * min, endedAt: Date.now(), subjectId: 'gone' }], subjects, 0);
    expect(rows[0].name).toBe('No subject');
  });
});
