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
