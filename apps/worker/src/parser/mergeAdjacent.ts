import { Interval } from '@outage/shared';

export function mergeAdjacent(intervals: Interval[]): Interval[] {
  if (intervals.length === 0) return [];

  const cloned = structuredClone(intervals);
  cloned.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const result: Interval[] = [cloned[0]];

  for (let i = 1; i < cloned.length; i++) {
    const prev = result[result.length - 1];
    const curr = cloned[i];

    if (
      prev.endsAt.getTime() === curr.startsAt.getTime() &&
      prev.kind === curr.kind
    ) {
      prev.endsAt = curr.endsAt;
    } else {
      result.push(curr);
    }
  }

  return result;
}
