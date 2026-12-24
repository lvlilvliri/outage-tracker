export const APP_NAME = "outage-tracker";

export type SlotStatus =
  | "yes"
  | "no"
  | "first"
  | "second"
  | "maybe"
  | "mfirst"
  | "msecond";

export type HourSlots = Record<string, SlotStatus>;
export type DayFact = Record<string, HourSlots>;

export type Fact = {
  update: string;
  today: number;
  data: Record<string, DayFact>;
};

export type Interval = {
  startsAt: Date;
  endsAt: Date;
  kind: "DEFINITE" | "POSSIBLE";
};

export const SCHEDULE_QUEUE = "schedule";
export const NOTIFY_QUEUE = "notify";
export const SEND_QUEUE = "send";

export type ScheduleDay = {
  day: string; // "2026-12-21"
  slots: SlotStatus[]; // 24 элемента
};

export type Notice = { text: string; isEmergency: boolean };
export type NoticeResponse = { notice: Notice | null };

export type ScheduleResponse = {
  subQueue: { code: string; name: string };
  updatedAt: string; // ISO-строка
  days: ScheduleDay[];
  notice: Notice | null;
};

export type QueueStatus = {
  subQueueCode: string;
  definite: { startsAt: Date; endsAt: Date } | null;
  possible: { startsAt: Date; endsAt: Date } | null;
};
