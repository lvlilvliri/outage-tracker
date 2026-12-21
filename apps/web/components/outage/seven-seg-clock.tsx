/**
 * Семисегментные часы H:MM:SS в стиле EVA-UI Countdown.
 * Сегменты взяты из components/evangelion/seven-seg.tsx (MIT),
 * но раскладка своя: часы бывают двузначными, а секунды — мельче, как сотые в оригинале.
 */

const DIGIT_MAP: Record<string, number> = {
  "0": 0b0111111,
  "1": 0b0000110,
  "2": 0b1011011,
  "3": 0b1001111,
  "4": 0b1100110,
  "5": 0b1101101,
  "6": 0b1111101,
  "7": 0b0000111,
  "8": 0b1111111,
  "9": 0b1101111,
  "-": 0b1000000,
};

const SEG_POLYS = [
  "8,2 48,2 40,14 16,14",
  "51,5 54,10 54,46 47,49 41,42 42,16",
  "47,51 54,54 54,90 51,95 42,84 41,58",
  "16,86 40,86 48,98 8,98",
  "9,51 15,58 14,84 5,95 2,90 2,54",
  "5,5 14,16 15,42 9,49 2,46 2,10",
  "11,50 18,43 38,43 45,50 38,57 18,57",
];

type Item = { ch: string; x: number; scale: number; y: number };

function Glyph({ ch, x, scale, y }: Item) {
  const t = `translate(${x}, ${y}) scale(${scale})`;
  if (ch === ":") {
    return (
      <g transform={t}>
        <circle cx={9} cy={31} r={5.2} className="eu-7seg-on" />
        <circle cx={9} cy={69} r={5.2} className="eu-7seg-on" />
      </g>
    );
  }
  const mask = DIGIT_MAP[ch] ?? 0;
  return (
    <g transform={t}>
      {SEG_POLYS.map((pts, i) => (
        <polygon key={i} points={pts} className={mask & (1 << i) ? "eu-7seg-on" : "eu-7seg-off"} />
      ))}
    </g>
  );
}

/** Раскладывает строку вида "14:52:07" по координатам. Последняя группа — мелкая. */
function layout(groups: string[]): { items: Item[]; width: number } {
  const items: Item[] = [];
  let x = 6;
  groups.forEach((group, gi) => {
    const small = gi === groups.length - 1 && groups.length > 2;
    const scale = small ? 0.78 : 1;
    const y = small ? 22 : 0;
    if (gi > 0) {
      items.push({ ch: ":", x: x - 4 * scale, scale, y });
      x += 16 * scale;
    }
    for (const ch of group) {
      items.push({ ch, x, scale, y });
      x += 64 * scale;
    }
  });
  return { items, width: x };
}

export function SevenSegClock({
  hours,
  minutes,
  seconds,
  className,
}: {
  hours: number | null;
  minutes: number | null;
  seconds: number | null;
  className?: string;
}) {
  const pad = (n: number | null) => (n === null ? "--" : String(n).padStart(2, "0"));
  const h = hours === null ? "-" : String(hours);
  const groups = [h, pad(minutes), pad(seconds)];
  const { items, width } = layout(groups);
  const label = hours === null ? "немає даних" : `${h} год ${pad(minutes)} хв ${pad(seconds)} с`;

  return (
    <svg
      viewBox={`0 0 ${width + 10} 104`}
      className={className}
      data-bloom
      role="img"
      aria-label={label}
      preserveAspectRatio="xMinYMid meet"
    >
      <g transform="translate(8, 2) skewX(-5)">
        {items.map((it, i) => (
          <Glyph key={i} {...it} />
        ))}
      </g>
    </svg>
  );
}
