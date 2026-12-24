import type { NoticeResponse, ScheduleResponse } from "@outage/shared";

export type SubQueueItem = { code: string; name: string };

// по умолчанию — через прокси Next (см. rewrites в next.config.ts)
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api";

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { signal, cache: "no-store" });
  if (!res.ok) {
    throw new Error(`API ${path} responded ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export function fetchSubQueues(signal?: AbortSignal) {
  return getJson<SubQueueItem[]>("/subqueues", signal);
}

export function fetchNotice(signal?: AbortSignal) {
  return getJson<NoticeResponse>("/notice", signal);
}

export function fetchSchedule(code: string, signal?: AbortSignal) {
  return getJson<ScheduleResponse>(`/schedules/${encodeURIComponent(code)}`, signal);
}
