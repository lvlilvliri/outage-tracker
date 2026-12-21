import type { ScheduleDay, SlotStatus } from "@outage/shared";

export const KYIV_TZ = "Europe/Kyiv";

/** Что происходит в одной половине часа. */
export type HalfState = "on" | "off" | "maybe";

/** Час → две половины (00–30, 30–60). */
const HALVES: Record<SlotStatus, [HalfState, HalfState]> = {
  yes: ["on", "on"],
  no: ["off", "off"],
  first: ["off", "on"],
  second: ["on", "off"],
  maybe: ["maybe", "maybe"],
  mfirst: ["maybe", "on"],
  msecond: ["on", "maybe"],
};

export function halvesOf(status: SlotStatus): [HalfState, HalfState] {
  return HALVES[status] ?? ["on", "on"];
}

/** 24 статуса → 48 получасов. */
export function toHalfSlots(slots: SlotStatus[]): HalfState[] {
  return slots.flatMap((s) => halvesOf(s));
}

/** Текущие дата и минута суток по Киеву, независимо от пояса браузера. */
export function kyivNow(now: Date = new Date()): { day: string; minute: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: KYIV_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "0";
  return {
    day: `${get("year")}-${get("month")}-${get("day")}`,
    minute: Number(get("hour")) * 60 + Number(get("minute")) + Number(get("second")) / 60,
  };
}

export function formatUpdatedAt(iso: string): string {
  return new Intl.DateTimeFormat("uk-UA", {
    timeZone: KYIV_TZ,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatDayLabel(day: string): string {
  // day = "2026-12-21"; полдень UTC, чтобы пояс не сдвинул дату
  return new Intl.DateTimeFormat("uk-UA", {
    timeZone: KYIV_TZ,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(`${day}T12:00:00Z`));
}

export function minutesToClock(min: number): string {
  const m = Math.round(min);
  const h = Math.floor(m / 60) % 24;
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** Ближайшее событие: когда выключат или когда включат. */
export type PowerStatus =
  | { state: "unknown" }
  | {
      state: HalfState;
      /** минут до смены состояния; null — до конца известных данных не меняется */
      minutesLeft: number | null;
      /** во что сменится */
      next: HalfState | null;
      /** во сколько (часы:минуты по Киеву) */
      at: string | null;
      /** доля текущего периода, которая уже прошла (0..1); null — начало неизвестно */
      progress: number | null;
      /** с какого времени длится текущее состояние */
      since: string | null;
    };

/**
 * Склеивает дни в одну шкалу получасов, находит текущий получас
 * и первую смену состояния после него.
 */
export function getPowerStatus(days: ScheduleDay[], now: Date = new Date()): PowerStatus {
  const { day: today, minute } = kyivNow(now);
  const sorted = [...days].sort((a, b) => a.day.localeCompare(b.day));
  const startIdx = sorted.findIndex((d) => d.day === today);
  if (startIdx === -1) return { state: "unknown" };

  const timeline = sorted.slice(startIdx).flatMap((d) => toHalfSlots(d.slots));
  const cur = Math.floor(minute / 30);
  const state = timeline[cur];
  if (!state) return { state: "unknown" };

  // начало текущего периода: идём назад, пока состояние то же
  let startSlot = cur;
  while (startSlot > 0 && timeline[startSlot - 1] === state) startSlot--;
  const knownStart = startSlot > 0;
  const startMinute = startSlot * 30;

  for (let i = cur + 1; i < timeline.length; i++) {
    if (timeline[i] !== state) {
      const changeMinute = i * 30;
      return {
        state,
        minutesLeft: changeMinute - minute,
        next: timeline[i],
        at: minutesToClock(changeMinute),
        progress: knownStart ? (minute - startMinute) / (changeMinute - startMinute) : null,
        since: knownStart ? minutesToClock(startMinute) : null,
      };
    }
  }
  return {
    state,
    minutesLeft: null,
    next: null,
    at: null,
    progress: null,
    since: knownStart ? minutesToClock(startMinute) : null,
  };
}

/** Интервал внутри дня для списка «коли не буде світла». */
export type DayInterval = { from: string; to: string; state: "off" | "maybe"; hours: number };

export function dayIntervals(slots: SlotStatus[]): DayInterval[] {
  const halves = toHalfSlots(slots);
  const result: DayInterval[] = [];
  let start = -1;
  for (let i = 0; i <= halves.length; i++) {
    const cur = i < halves.length ? halves[i] : "on";
    const prev = i > 0 ? halves[i - 1] : "on";
    if (cur !== prev) {
      if (start !== -1 && prev !== "on") {
        result.push({
          from: minutesToClock(start * 30),
          to: i === 48 ? "24:00" : minutesToClock(i * 30),
          state: prev,
          hours: (i - start) / 2,
        });
      }
      start = cur === "on" ? -1 : i;
    }
  }
  return result;
}

export function kyivClock(now: Date): string {
  return new Intl.DateTimeFormat("uk-UA", {
    timeZone: KYIV_TZ,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(now);
}

/** Сколько часов без света за день (maybe не считаем). */
export function offHours(slots: SlotStatus[]): number {
  return toHalfSlots(slots).filter((h) => h === "off").length / 2;
}

/** "2026-12-21" + 1 → "2026-12-22" (считаем в UTC, чтобы пояс не мешал). */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
