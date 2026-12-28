"use client";

import { EvaProgress } from "@/components/evangelion/progress";
import type { HalfState, PowerStatus } from "@/lib/schedule";
import { SevenSegClock } from "./seven-seg-clock";

const TITLE: Record<HalfState, string> = {
  on: "Світло є",
  off: "Світла немає",
  maybe: "Можливе відключення",
};

/** Подпись над цифрами: японский акцент в духе EVA + украинский смысл. */
const HEAD: Record<HalfState, { jp: string; ua: string }> = {
  on: { jp: "切断されるまで", ua: "До відключення" },
  off: { jp: "電源を入れる前に", ua: "До увімкнення" },
  maybe: { jp: "状況が変わるまで", ua: "До зміни стану" },
};

/** Шкала срочности вместо STOP…DANGER: сколько осталось до смены. */
const LAMPS = [
  { id: "far", label: "> 6 год", min: 360 },
  { id: "calm", label: "3–6 год", min: 180 },
  { id: "soon", label: "1–3 год", min: 60 },
  { id: "near", label: "< 1 год", min: 15 },
  { id: "now", label: "< 15 хв", min: 0 },
] as const;

function lampFor(minutesLeft: number | null) {
  if (minutesLeft === null) return null;
  return LAMPS.find((l) => minutesLeft >= l.min)?.id ?? "now";
}

function split(minutes: number) {
  // round, а не floor: минуты дробные, и 21579 с хранится как 21578.9999…
  const s = Math.max(0, Math.round(minutes * 60));
  return { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

export function PowerCountdown({
  status,
  queueName,
}: {
  status: PowerStatus;
  queueName: string;
}) {
  if (status.state === "unknown") {
    return (
      <section className="eu-panel ot-hero" data-state="unknown">
        <p className="ot-eyebrow">{queueName}</p>
        <h2 className="ot-hero-title">Немає даних на сьогодні</h2>
        <p className="ot-muted">
          ДТЕК ще не опублікував графік. Сторінка оновиться сама.
        </p>
      </section>
    );
  }

  const { state, minutesLeft, next, at, progress, since } = status;
  const t = minutesLeft === null ? null : split(minutesLeft);
  const lamp = lampFor(minutesLeft);
  const gridPower = state === "on";

  return (
    <section
      className="eu-countdown-chassis ot-hero"
      data-power={gridPower ? "external" : "internal"}
      data-state={state}
      data-urgent={lamp === "now" ? "" : undefined}
      aria-live="polite"
    >
      <div className="eu-cd-beam-top" aria-hidden="true" />

      <header className="ot-hero-top">
        <div className="ot-hero-main">
          <p className="ot-eyebrow">
            <span className="ot-dot" aria-hidden />
            {queueName}
            {since ? (
              <span className="ot-eyebrow-dim"> · з {since}</span>
            ) : null}
          </p>
          <h2 className="ot-hero-title">{TITLE[state]}</h2>
        </div>
        {t && next ? (
          <p className="ot-hero-sub">
            {HEAD[state].ua} о <b>{at}</b>
          </p>
        ) : (
          <p className="ot-hero-sub">Змін до кінця відомого графіка немає</p>
        )}
      </header>

      <div className="eu-cd-grid ot-cd-grid">
        <div className="eu-cd-left">
          <div className="eu-cd-head">
            <span className="eu-cd-jp">{HEAD[state].jp}</span>
            <span className="eu-cd-en">
              {t && next ? HEAD[state].ua : "Без змін"}
            </span>
          </div>

          <SevenSegClock
            className="eu-cd-svg ot-digits"
            hours={t ? t.h : null}
            minutes={t ? t.m : null}
            seconds={t ? t.s : null}
          />

          <div
            className="eu-cd-lamps"
            role="radiogroup"
            aria-label="Скільки лишилось"
          >
            {LAMPS.map((l) => (
              <div
                key={l.id}
                className="eu-cd-lamp ot-lamp"
                role="radio"
                aria-checked={lamp === l.id}
                aria-disabled="true"
              >
                <span>{l.label}</span>
                <i className="eu-cd-lamp-bar" aria-hidden="true" />
              </div>
            ))}
          </div>
        </div>

        <div className="eu-cd-right">
          <div className="eu-cd-power-box ot-power-box" data-lit={!gridPower}>
            <span>
              <strong>内部</strong>
              <small>Автономне живлення</small>
            </span>
            <i className="eu-cd-stripes" aria-hidden="true" />
          </div>
          <div className="eu-cd-mid-plate">
            <strong>オデッサの行列</strong>
            <small>{queueName} · ДТЕК Одеса</small>
          </div>
          <div className="eu-cd-power-box ot-power-box" data-lit={gridPower}>
            <span>
              <strong>鎖</strong>
              <small>Мережа</small>
            </span>
            <i className="eu-cd-stripes" aria-hidden="true" />
          </div>
        </div>
      </div>

      {progress !== null && next ? (
        <div className="ot-hero-progress">
          <EvaProgress
            value={Math.round(progress * 100)}
            tone={state === "on" ? "mint" : state === "off" ? "red" : "amber"}
            size="sm"
            label={`${since} → ${at}`}
            showValue
            formatValue={(v) => `${v}%`}
          />
        </div>
      ) : null}
    </section>
  );
}
