"use client";

import { useEffect, useMemo, useState } from "react";
import type { ScheduleResponse } from "@outage/shared";
import { EvaShell } from "@/components/evangelion/shell";
import { EvaStatTile } from "@/components/evangelion/sync/stat-tile";
import { fetchSchedule, fetchSubQueues, type SubQueueItem } from "@/lib/api";
import {
  addDays,
  formatUpdatedAt,
  getPowerStatus,
  kyivClock,
  kyivNow,
  offHours,
} from "@/lib/schedule";
import { DayTimeline } from "./day-timeline";
import { PowerCountdown } from "./power-countdown";
import { QueuePicker } from "./queue-picker";
import "./outage.css";

const DTEK_URL = "https://www.dtek-oem.com.ua/ua/shutdowns";
const REFRESH_MS = 5 * 60 * 1000;

/** null на сервере и при первом рендере — время берём только в браузере. */
function useNow(intervalMs = 1000) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function OutageApp() {
  const [queues, setQueues] = useState<SubQueueItem[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fx, setFx] = useState(true);
  const now = useNow();

  useEffect(() => {
    const ctrl = new AbortController();
    fetchSubQueues(ctrl.signal)
      .then(setQueues)
      .catch((e) => {
        if (!ctrl.signal.aborted)
          setError(`Не вдалося завантажити черги: ${e.message}`);
      });
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    if (!selected) return;
    const ctrl = new AbortController();

    const load = (initial: boolean) => {
      if (initial) setLoading(true);
      fetchSchedule(selected, ctrl.signal)
        .then((data) => {
          setSchedule(data);
          setError(null);
        })
        .catch((e) => {
          if (!ctrl.signal.aborted)
            setError(`Не вдалося завантажити графік: ${e.message}`);
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoading(false);
        });
    };

    setSchedule(null);
    load(true);
    const id = setInterval(() => load(false), REFRESH_MS);
    return () => {
      ctrl.abort();
      clearInterval(id);
    };
  }, [selected]);

  const { day: today, minute } = now ? kyivNow(now) : { day: "", minute: 0 };
  const status = useMemo(
    () => (schedule && now ? getPowerStatus(schedule.days, now) : null),
    [schedule, now],
  );
  const days = schedule
    ? [...schedule.days]
        .filter((d) => !today || d.day >= today)
        .sort((a, b) => a.day.localeCompare(b.day))
    : [];
  const todayDay = days.find((d) => d.day === today);
  const tomorrowDay = today
    ? days.find((d) => d.day === addDays(today, 1))
    : undefined;
  const queueName = schedule?.subQueue.name ?? "";

  const plate =
    !status || status.state === "unknown"
      ? { tone: "neutral" as const, label: "Очікування" }
      : status.state === "on"
        ? { tone: "ok" as const, label: "Увімкнено" }
        : status.state === "off"
          ? { tone: "alert" as const, label: "Відключення" }
          : { tone: "warn" as const, label: "Можливе відключення" };

  return (
    <EvaShell theme="modern" postProcessing={fx} className="ot-shell">
      <div
        className="ot-root"
        data-fx={fx ? "on" : "off"}
        data-state={status?.state ?? "idle"}
      >
        <div className="ot-aura" aria-hidden />
        <main className="ot-main">
          <header className="ot-header">
            <div className="ot-brand">
              <span className="ot-logo" aria-hidden>
                <span />
              </span>
              <div>
                <p className="ot-kicker">Одеса · ДТЕК</p>
                <h1 className="ot-title">Графік відключень</h1>
              </div>
            </div>
            <div className="ot-header-side">
              <span className="ot-clock" suppressHydrationWarning>
                {now ? kyivClock(now) : "--:--:--"}
              </span>
              <div
                className="eu-seg ot-fx-toggle"
                role="radiogroup"
                aria-label="Візуальні ефекти"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={fx}
                  className="eu-seg-item"
                  onClick={() => setFx(true)}
                >
                  FX
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!fx}
                  className="eu-seg-item"
                  onClick={() => setFx(false)}
                >
                  Off
                </button>
              </div>
            </div>
          </header>

          <section className="eu-panel ot-picker-panel">
            <header className="ot-panel-head">
              <span className="ot-panel-title">Ваша черга</span>
              <a
                className="ot-link"
                href={DTEK_URL}
                target="_blank"
                rel="noreferrer"
              >
                Не знаєте свою? Перевірте на сайті ДТЕК ↗
              </a>
            </header>
            {queues.length > 0 ? (
              <QueuePicker
                items={queues}
                value={selected}
                onChange={setSelected}
              />
            ) : !error ? (
              <div className="ot-skeleton ot-skeleton-picker" />
            ) : null}
          </section>

          {error ? (
            <div className="ot-error" role="alert">
              <span className="ot-error-k">Помилка</span>
              <p className="ot-muted">{error}</p>
            </div>
          ) : null}

          {!selected ? (
            <section className="ot-empty">
              <p className="ot-empty-title">Оберіть чергу</p>
              <p className="ot-muted">
                Покажемо, чи є зараз світло, скільки лишилось до наступного
                відключення і графік на сьогодні та завтра.
              </p>
            </section>
          ) : null}

          {selected && loading && !schedule ? (
            <>
              <div className="ot-skeleton ot-skeleton-hero" />
              <div className="ot-skeleton ot-skeleton-day" />
            </>
          ) : null}

          {schedule && status ? (
            <>
              <PowerCountdown status={status} queueName={queueName} />

              <div className="ot-stats">
                <EvaStatTile
                  label="Статус"
                  labelJp="状態"
                  value={plate.label}
                  tone={plate.tone === "neutral" ? "default" : plate.tone}
                  caption={queueName}
                />
                <EvaStatTile
                  label="Сьогодні без світла"
                  labelJp="停電"
                  value={todayDay ? offHours(todayDay.slots) : "—"}
                  unit={todayDay ? "год" : undefined}
                  tone={
                    todayDay && offHours(todayDay.slots) > 0 ? "alert" : "ok"
                  }
                  caption={todayDay ? "за графіком" : "немає даних"}
                />
                <EvaStatTile
                  label="Завтра"
                  labelJp="明日"
                  value={tomorrowDay ? offHours(tomorrowDay.slots) : "—"}
                  unit={tomorrowDay ? "год" : undefined}
                  caption={tomorrowDay ? "без світла" : "ще не опубліковано"}
                />
                <EvaStatTile
                  label="Оновлено"
                  labelJp="更新"
                  value={formatUpdatedAt(schedule.updatedAt)}
                  caption="дані ДТЕК"
                />
              </div>

              {days.length > 0 ? (
                days.map((d) => (
                  <DayTimeline
                    key={d.day}
                    day={d}
                    isToday={d.day === today}
                    title={
                      d.day === today
                        ? "Сьогодні"
                        : d === tomorrowDay
                          ? "Завтра"
                          : ""
                    }
                    nowMinute={d.day === today ? minute : null}
                  />
                ))
              ) : (
                <p className="ot-muted">
                  Графік на сьогодні ще не опубліковано.
                </p>
              )}
            </>
          ) : null}

          <footer className="ot-footer">
            Неофіційний сервіс. Дані з сайту ДТЕК Одеські електромережі,
            оновлення кожні 15 хв. Перевіряйте офіційні повідомлення.
          </footer>
        </main>
        <div className="ot-fx" aria-hidden />
      </div>
    </EvaShell>
  );
}
