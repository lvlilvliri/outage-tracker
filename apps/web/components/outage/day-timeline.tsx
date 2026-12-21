import type { ScheduleDay } from "@outage/shared";
import { dayIntervals, formatDayLabel, halvesOf, offHours } from "@/lib/schedule";

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const pad = (n: number) => String(n).padStart(2, "0");

export function DayTimeline({
  day,
  isToday,
  title,
  nowMinute,
}: {
  day: ScheduleDay;
  isToday: boolean;
  /** «Сьогодні», «Завтра» или пусто — тогда только дата */
  title: string;
  /** минута суток по Киеву — только для сегодняшнего дня */
  nowMinute: number | null;
}) {
  const off = offHours(day.slots);
  const intervals = dayIntervals(day.slots);
  const nowHour = nowMinute === null ? null : Math.floor(nowMinute / 60);

  return (
    <section className="eu-panel ot-day" data-today={isToday ? "" : undefined}>
      <header className="ot-panel-head">
        <div className="ot-day-title">
          {title ? <span className="ot-panel-title">{title}</span> : null}
          <span className="ot-day-date">{formatDayLabel(day.day)}</span>
        </div>
        <span className="eu-badge" data-variant={off > 0 ? "emergency" : undefined}>
          {off > 0 ? `${off} год без світла` : "Без відключень"}
        </span>
      </header>

      <div className="ot-track" role="list" aria-label="Графік по годинах">
        {HOURS.map((h) => {
          const status = day.slots[h];
          const [a, b] = halvesOf(status);
          const isNow = nowHour === h;
          return (
            <div
              key={h}
              className="ot-hour"
              role="listitem"
              aria-label={`${pad(h)}:00`}
              data-now={isNow ? "" : undefined}
              data-past={nowHour !== null && h < nowHour ? "" : undefined}
            >
              <div className="ot-cell">
                <span className="ot-half" data-state={a} />
                <span className="ot-half" data-state={b} />
                {isNow && nowMinute !== null ? (
                  <span className="ot-now" style={{ left: `${((nowMinute % 60) / 60) * 100}%` }} aria-hidden />
                ) : null}
              </div>
              <span className="ot-hour-label">{pad(h)}</span>
            </div>
          );
        })}
      </div>

      {intervals.length > 0 ? (
        <ul className="ot-intervals">
          {intervals.map((it) => (
            <li key={`${it.from}-${it.state}`} data-state={it.state}>
              <span className="ot-iv-time">
                {it.from}
                <span className="ot-iv-dash">–</span>
                {it.to}
              </span>
              <span className="ot-iv-kind">{it.state === "off" ? "Немає світла" : "Можливо"}</span>
              <span className="ot-iv-dur">{it.hours} год</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ot-muted">Світло має бути весь день.</p>
      )}
    </section>
  );
}
