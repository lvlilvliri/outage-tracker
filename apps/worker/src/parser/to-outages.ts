import { HourSlots, Interval, SlotStatus } from '@outage/shared';

type Kind = Interval['kind'];

const HALVES: Record<SlotStatus, [Kind | null, Kind | null]> = {
  yes: [null, null],
  no: ['DEFINITE', 'DEFINITE'],
  first: ['DEFINITE', null],
  second: [null, 'DEFINITE'],
  maybe: ['POSSIBLE', 'POSSIBLE'],
  mfirst: ['POSSIBLE', null],
  msecond: [null, 'POSSIBLE'],
};

export function toOutages(dayStart: Date, hours: HourSlots): Interval[] {
  const slots: (Kind | null)[] = [];
  for (let h = 1; h <= 24; h++) {
    slots.push(...HALVES[hours[String(h)]]);
  }

  const SLOT_MS = 30 * 60 * 1000;
  const slotTime = (i: number) => new Date(dayStart.getTime() + i * SLOT_MS);

  const outages: Interval[] = [];
  let start = -1; // индекс начала текущего интервала, -1 = нет открытого

  for (let i = 0; i <= 48; i++) {
    const current = i < 48 ? slots[i] : null; // i = 48 — «за концом дня», закрывает хвост
    const previous = i > 0 ? slots[i - 1] : null;

    if (current !== previous) {
      // закрываем интервал, если он был открыт
      if (start !== -1) {
        outages.push({
          startsAt: slotTime(start),
          endsAt: slotTime(i),
          kind: previous!,
        });
        start = -1;
      }
      // открываем новый, если начался тип отключения
      if (current !== null) start = i;
    }
  }

  return outages;
}
