import { SlotStatus } from '@outage/shared';

export type DayRow = { subQueueCode: string; day: Date; slots: SlotStatus[] };

export function diffSchedules(prev: DayRow[], next: DayRow[]): string[] {
  const changed = prev.flatMap((prevItem) => {
    const pair = next.find(
      (nextItem) =>
        prevItem.subQueueCode === nextItem.subQueueCode &&
        prevItem.day.getTime() === nextItem.day.getTime(),
    );
    if (!pair) return [];

    const isChanged = prevItem.slots.some((s, i) => s !== pair.slots[i]);
    return isChanged ? [prevItem.subQueueCode] : [];
  });

  return [...new Set(changed)];
}
