import { Interval } from '@outage/shared';
import { mergeAdjacent } from './mergeAdjacent';

const t = (s: string) => {
  const [day, time] = s.split(' ');
  return new Date(`2026-12-${day}T${time}:00+02:00`);
};

const iv = (
  from: string,
  to: string,
  kind: Interval['kind'] = 'DEFINITE',
): Interval => ({ startsAt: t(from), endsAt: t(to), kind });

describe('mergeAdjacent', () => {
  it('returns empty array for empty input', () => {
    expect(mergeAdjacent([])).toEqual([]);
  });

  it('merges outage that crosses midnight into one interval', () => {
    const input = [
      iv('22 22:00', '23 00:00'), // конец первого дня
      iv('23 00:00', '23 02:00'), // начало второго
    ];
    expect(mergeAdjacent(input)).toEqual([iv('22 22:00', '23 02:00')]);
  });

  it('does not merge adjacent intervals of different kind', () => {
    const input = [
      iv('22 22:00', '23 00:00', 'DEFINITE'),
      iv('23 00:00', '23 02:00', 'POSSIBLE'),
    ];
    expect(mergeAdjacent(input)).toEqual(input);
  });

  it('keeps intervals with a gap between them separate', () => {
    const input = [iv('22 10:00', '22 12:00'), iv('22 13:00', '22 14:00')];
    expect(mergeAdjacent(input)).toEqual(input);
  });

  it('merges a chain of three adjacent intervals', () => {
    const input = [
      iv('22 22:00', '23 00:00'),
      iv('23 00:00', '23 03:00'),
      iv('23 03:00', '23 05:00'),
    ];
    expect(mergeAdjacent(input)).toEqual([iv('22 22:00', '23 05:00')]);
  });

  it('sorts input before merging', () => {
    const input = [
      iv('23 00:00', '23 02:00'),
      iv('22 10:00', '22 12:00'),
      iv('22 22:00', '23 00:00'),
    ];
    expect(mergeAdjacent(input)).toEqual([
      iv('22 10:00', '22 12:00'),
      iv('22 22:00', '23 02:00'),
    ]);
  });

  it('does not mutate the input array', () => {
    const input = [iv('22 22:00', '23 00:00'), iv('23 00:00', '23 02:00')];
    const snapshot = structuredClone(input);
    mergeAdjacent(input);
    expect(input).toEqual(snapshot);
  });
});
