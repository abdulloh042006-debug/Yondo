import { describe, expect, it, vi } from 'vitest';
import { ageOn, dobProblem, latestAdultDob } from './age';

describe('18+ helpers (the server decides; these only explain early)', () => {
  it('counts birthdays exactly', () => {
    expect(ageOn('2008-11-19', '2026-11-19')).toBe(18);
    expect(ageOn('2008-11-20', '2026-11-19')).toBe(17);
  });
  it('flags under 18, future and implausible dates', () => {
    expect(dobProblem('2008-11-19', '2026-11-19')).toBeNull();
    expect(dobProblem('2008-11-20', '2026-11-19')).toBe('age.under18');
    expect(dobProblem('2027-01-01', '2026-11-19')).toBe('age.invalid');
    expect(dobProblem('1890-01-01', '2026-11-19')).toBe('age.invalid');
    expect(dobProblem('', '2026-11-19')).toBe('age.invalid');
  });
  it('gives the latest adult birth date for the date picker', () => {
    expect(latestAdultDob('2026-11-19')).toBe('2008-11-19');
    expect(latestAdultDob('2028-02-29')).toBe('2010-02-28');
  });
  it('rejects days that would roll into the next month and preserves February birthdays', () => {
    for (const day of ['2003-02-29', '2004-04-31', '2004-02-30']) {
      expect(dobProblem(day, '2026-11-19')).toBe('age.invalid');
    }
    expect(dobProblem('2008-02-29', '2026-02-28')).toBe('age.under18');
    expect(dobProblem('2008-02-29', '2026-03-01')).toBeNull();
  });
  it('uses the server UTC day when Tashkent has already crossed midnight', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-02-28T19:00:00Z'));
      const local = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent' });
      expect(local.format(new Date())).toBe('01/03/2026');
      expect(latestAdultDob()).toBe('2008-02-28');
      expect(ageOn('2008-02-29')).toBe(17);
      expect(dobProblem('2008-02-29')).toBe('age.under18');
      vi.setSystemTime(new Date('2026-03-01T00:00:00Z'));
      expect(latestAdultDob()).toBe('2008-03-01');
      expect(ageOn('2008-02-29')).toBe(18);
      expect(dobProblem('2008-02-29')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
