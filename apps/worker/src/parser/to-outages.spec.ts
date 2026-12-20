import { HourSlots, Interval, SlotStatus } from '@outage/shared';
import { toOutages } from './to-outages';

const DAY = new Date('2026-12-19T00:00:00+02:00');

function hours(
  overrides: Record<number, string> = {},
  fill: SlotStatus = 'yes',
): HourSlots {
  const result: Record<string, string> = {};
  for (let h = 1; h <= 24; h++) {
    result[String(h)] = overrides[h] ?? fill;
  }
  return result as HourSlots;
}

function at(h: number, m = 0): Date {
  return new Date(DAY.getTime() + (h * 60 + m) * 60_000);
}

describe('toOutages', () => {
  it('return no intervals if all "yes" ', () => {
    const result = toOutages(DAY, hours());
    expect(result).toEqual([]);
  });
  it('returns 1 interval 0-24 if all "no"', () => {
    const result = toOutages(DAY, hours({}, 'no'));
    expect(result).toEqual([
      {
        startsAt: at(0),
        endsAt: at(24),
        kind: 'DEFINITE',
      },
    ] as Interval[]);
  });
  it('treats "first" as the first half-hour', () => {
    const result = toOutages(DAY, hours({ 3: 'first' }));
    expect(result).toEqual([
      {
        startsAt: at(2),
        endsAt: at(2, 30),
        kind: 'DEFINITE',
      },
    ] as Interval[]);
  });
  it('returns 2:30 - 4:30 interval ', () => {
    const result = toOutages(DAY, hours({ 3: 'second', 4: 'no', 5: 'first' }));
    expect(result).toEqual([
      {
        startsAt: at(2, 30),
        endsAt: at(4, 30),
        kind: 'DEFINITE',
      },
    ] as Interval[]);
  });
  it('returns 9:00 - 10:00 interval but POSSIBLE', () => {
    const result = toOutages(DAY, hours({ 10: 'maybe' }));
    expect(result).toEqual([
      {
        startsAt: at(9),
        endsAt: at(10),
        kind: 'POSSIBLE',
      },
    ] as Interval[]);
  });
  it('returns 2 intervals with different kinds', () => {
    const result = toOutages(DAY, hours({ 1: 'no', 2: 'maybe' }));
    expect(result).toEqual([
      {
        startsAt: at(0),
        endsAt: at(1),
        kind: 'DEFINITE',
      },
      {
        startsAt: at(1),
        endsAt: at(2),
        kind: 'POSSIBLE',
      },
    ] as Interval[]);
  });
});
