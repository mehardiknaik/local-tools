import { useCallback, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { cx } from '@/components/ui';
import {
  HEIGHT,
  PAD,
  TICKS,
  labelEvery,
  niceMax,
  tooltipLeft,
  useTapAway,
  useWidth
} from './chart';
import style from './Calc.module.scss';

export interface AreaPoint {
  label: string;
  /** Amount paid in so far. */
  invested: number;
  /** What it is worth. */
  value: number;
}

/**
 * Value against amount invested over time: two lines with a light wash under
 * each, so the band between them is what the money earned. A crosshair and
 * tooltip follow the pointer, or the arrow keys when focused. An optional
 * dashed reference line marks a target.
 */
const AreaChart = ({
  points,
  names,
  format,
  formatAxis,
  target
}: {
  points: AreaPoint[];
  /** Names of the invested line and the value line. */
  names: [string, string];
  format: (n: number) => string;
  formatAxis: (n: number) => string;
  target?: { label: string; value: number };
}) => {
  const [ref, width] = useWidth<HTMLDivElement>(10);
  const [active, setActive] = useState<number | null>(null);
  const clear = useCallback(() => setActive(null), []);
  useTapAway(ref, active !== null, clear);

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(0, target?.value ?? 0, ...points.map((p) => p.value)));
  const last = Math.max(1, points.length - 1);
  const x = (i: number) => PAD.left + (i / last) * plotW;
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const every = labelEvery(points.length, plotW);

  const line = (key: 'invested' | 'value') =>
    points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p[key])}`).join('');
  const base = `L${x(points.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;
  // Band between the two lines: along the value line, back along the invested line.
  const band =
    line('value') +
    points
      .map((p, i) => [i, p] as const)
      .reverse()
      .map(([i, p]) => `L${x(i)},${y(p.invested)}`)
      .join('') +
    'Z';

  const indexAt = (clientX: number, el: HTMLElement) => {
    const left = el.getBoundingClientRect().left;
    const i = Math.round(((clientX - left - PAD.left) / plotW) * last);
    return Math.min(points.length - 1, Math.max(0, i));
  };

  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    setActive((a) =>
      Math.min(points.length - 1, Math.max(0, (a ?? (step > 0 ? -1 : points.length)) + step))
    );
  };

  const hovered = active === null ? null : points[active];

  return (
    <div className={style.chart}>
      <ul className={style.legend}>
        {names.map((name, i) => (
          <li key={name}>
            <span className={cx(style.lineKey, i ? style.series2 : style.series1)} />
            {name}
          </li>
        ))}
      </ul>

      <div
        ref={ref}
        className={style.plot}
        tabIndex={0}
        aria-label={`${names[1]} and ${names[0]} by year. Use the left and right arrow keys to read each year.`}
        // Mouse: hover. Touch: tap a year, or drag sideways across the years.
        onPointerDown={(e: PointerEvent<HTMLDivElement>) =>
          setActive(indexAt(e.clientX, e.currentTarget))
        }
        onPointerMove={(e: PointerEvent<HTMLDivElement>) =>
          setActive(indexAt(e.clientX, e.currentTarget))
        }
        // A finger lifting also "leaves": keep the tapped year until a tap elsewhere.
        onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}>
        <svg width={width} height={HEIGHT} aria-hidden="true">
          {Array.from({ length: TICKS + 1 }, (_, t) => {
            const v = (max / TICKS) * t;
            return (
              <g key={t}>
                <line
                  x1={PAD.left}
                  x2={PAD.left + plotW}
                  y1={y(v)}
                  y2={y(v)}
                  className={t ? style.grid : style.baseline}
                />
                <text x={PAD.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className={style.axis}>
                  {formatAxis(v)}
                </text>
              </g>
            );
          })}

          {points.length > 1 && (
            <>
              <path d={line('invested') + base} className={cx(style.wash, style.series1)} />
              <path d={band} className={cx(style.wash, style.series2)} />
              <path d={line('invested')} className={cx(style.line, style.stroke1)} />
              <path d={line('value')} className={cx(style.line, style.stroke2)} />
            </>
          )}

          {target && (
            <g>
              <line
                x1={PAD.left}
                x2={PAD.left + plotW}
                y1={y(target.value)}
                y2={y(target.value)}
                className={style.reference}
              />
              <text
                x={PAD.left + plotW}
                y={y(target.value) - 6}
                textAnchor="end"
                className={style.referenceLabel}>
                {target.label} {formatAxis(target.value)}
              </text>
            </g>
          )}

          {points.map(
            (p, i) =>
              i % every === 0 && (
                <text
                  key={p.label}
                  x={x(i)}
                  y={HEIGHT - 8}
                  textAnchor="middle"
                  className={style.axis}>
                  {p.label}
                </text>
              )
          )}

          {hovered && active !== null && (
            <g>
              <line
                x1={x(active)}
                x2={x(active)}
                y1={PAD.top}
                y2={y(0)}
                className={style.crosshair}
              />
              <circle
                cx={x(active)}
                cy={y(hovered.invested)}
                r={5}
                className={cx(style.marker, style.series1)}
              />
              <circle
                cx={x(active)}
                cy={y(hovered.value)}
                r={5}
                className={cx(style.marker, style.series2)}
              />
            </g>
          )}
        </svg>

        {hovered && active !== null && (
          <div
            className={style.tooltip}
            aria-live="polite"
            style={{
              left: tooltipLeft(x(active), width),
              top: Math.max(0, y(hovered.value) - 12)
            }}>
            <strong>{hovered.label}</strong>
            <span>
              <i className={cx(style.swatch, style.series2)} />
              {names[1]} <b>{format(hovered.value)}</b>
            </span>
            <span>
              <i className={cx(style.swatch, style.series1)} />
              {names[0]} <b>{format(hovered.invested)}</b>
            </span>
            <span>
              Earned <b>{format(hovered.value - hovered.invested)}</b>
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default AreaChart;
