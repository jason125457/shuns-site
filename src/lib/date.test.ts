import { describe, expect, it } from 'vitest';
import { formatFilmDate, formatMonth } from './date';

describe('formatFilmDate', () => {
  it('pads month and day and ignores the local time zone', () => {
    expect(formatFilmDate(new Date('2024-01-05'))).toBe('2024.01.05');
    expect(formatFilmDate(new Date('2026-10-25'))).toBe('2026.10.25');
  });
});

describe('formatMonth', () => {
  it('writes the year and month and ignores the local time zone', () => {
    expect(formatMonth(new Date('2026-11-01'))).toBe('2026 年 11 月');
    expect(formatMonth(new Date('2024-01'))).toBe('2024 年 1 月');
  });
});
