import { Outage } from '@outage/db';
import { QueueStatus } from '@outage/shared';
import { formatInTimeZone } from 'date-fns-tz';

const TZ = 'Europe/Kyiv';

/** "20:00" или "завтра о 10:00" */
export function formatAt(date: Date, now: Date): string {
  const time = formatInTimeZone(date, TZ, 'HH:mm');
  const sameDay =
    formatInTimeZone(date, TZ, 'yyyy-MM-dd') ===
    formatInTimeZone(now, TZ, 'yyyy-MM-dd');
  return sameDay ? `о ${time}` : `завтра о ${time}`;
}

/** "2 год 5 хв" / "45 хв" */
function formatIn(date: Date, now: Date): string {
  const totalMin = Math.max(
    0,
    Math.round((date.getTime() - now.getTime()) / 60_000),
  );
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h} год ${m} хв` : `${m} хв`;
}

// «⚡ Черга 3.1: відключення о 20:00 (через 30 хв), до 23:00»
export function formatOutageSoon(
  outage: Pick<Outage, 'subQueueCode' | 'startsAt' | 'endsAt'>,
  now = new Date(),
): string {
  const name = `Черга ${outage.subQueueCode.replace('GPV', '')}`;
  return (
    `⚡ ${name}: відключення ${formatAt(outage.startsAt, now)} (через ${formatIn(outage.startsAt, now)})\n` +
    `Світла не буде до ${formatAt(outage.endsAt, now).replace(/^о /, '')}`
  );
}

export function formatQueueStatus(s: QueueStatus, now: Date): string {
  const name = `Черга ${s.subQueueCode.replace('GPV', '')}`;
  const { definite, possible } = s;

  let text: string;
  if (!definite) {
    text = `🟢 ${name}: світло є, відключень не заплановано`;
  } else if (definite.startsAt <= now) {
    text = `🔴 ${name}: світла немає\n   увімкнуть ${formatAt(definite.endsAt, now)} (через ${formatIn(definite.endsAt, now)})`;
  } else {
    text = `🟢 ${name}: світло є\n   відключення ${formatAt(definite.startsAt, now)} (через ${formatIn(definite.startsAt, now)})`;
  }

  // возможное показываем, только если оно раньше точного (или точного нет)
  if (possible && (!definite || possible.startsAt < definite.startsAt)) {
    const from = formatInTimeZone(possible.startsAt, TZ, 'HH:mm');
    const to = formatInTimeZone(possible.endsAt, TZ, 'HH:mm');
    text += `\n   ⚠️ можливе відключення ${from}–${to}`;
  }

  return text;
}
