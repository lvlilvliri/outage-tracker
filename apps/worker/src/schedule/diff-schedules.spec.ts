import { SlotStatus } from '@outage/shared';
import { DayRow, diffSchedules } from './diff-schedules';

const TODAY = '2026-12-28';
const TOMORROW = '2026-12-29';

const row = (code: string, day: string, slots: SlotStatus[]): DayRow => ({
  subQueueCode: code,
  day: new Date(`${day}T00:00:00Z`),
  slots,
});

describe('diffSchedules', () => {
  it('returns nothing if schedules are equal', () => {
    const make = () => [row('GPV3.1', TODAY, ['yes', 'no'])];

    expect(diffSchedules(make(), make())).toEqual([]);
  });

  it('returns only the changed queue', () => {
    const prev = [
      row('GPV3.1', TODAY, ['yes', 'no']),
      row('GPV3.2', TODAY, ['yes', 'no']),
    ];
    const next = [
      row('GPV3.1', TODAY, ['no', 'no']),
      row('GPV3.2', TODAY, ['yes', 'no']),
    ];

    expect(diffSchedules(prev, next)).toEqual(['GPV3.1']);
  });

  it('ignores a day that was not in the previous version', () => {
    const prev = [row('GPV3.1', TODAY, ['yes', 'no'])];
    const next = [
      row('GPV3.1', TODAY, ['yes', 'no']),
      row('GPV3.1', TOMORROW, ['no', 'no']),
    ];

    expect(diffSchedules(prev, next)).toEqual([]);
  });

  it('returns the code once if both days changed', () => {
    const prev = [
      row('GPV3.1', TODAY, ['yes', 'no']),
      row('GPV3.1', TOMORROW, ['yes', 'no']),
    ];
    const next = [
      row('GPV3.1', TODAY, ['no', 'no']),
      row('GPV3.1', TOMORROW, ['no', 'no']),
    ];

    expect(diffSchedules(prev, next)).toEqual(['GPV3.1']);
  });
});
