import { useCallback, useState } from 'react';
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

export interface BarDatum {
  label: string;
  /** Bottom segment, then top segment. */
  values: [number, number];
}

const GAP = 2; // surface gap between the two segments
const RADIUS = 4;

/** Rectangle with only its top corners rounded. */
function topRounded(x: number, y: number, w: number, h: number) {
  const r = Math.min(RADIUS, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/**
 * Two-series stacked bar chart, one bar per row, with a tooltip on hover or
 * keyboard focus. Pair it with a table: it is not readable by screen readers
 * on its own.
 */
const StackedBars = ({
  data,
  series,
  format,
  formatAxis
}: {
  data: BarDatum[];
  series: [string, string];
  format: (n: number) => string;
  formatAxis: (n: number) => string;
}) => {
  const [ref, width] = useWidth<HTMLDivElement>(10);
  const [active, setActive] = useState<number | null>(null);
  const clear = useCallback(() => setActive(null), []);
  useTapAway(ref, active !== null, clear);

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const ticks = TICKS;
  const max = niceMax(Math.max(0, ...data.map((d) => d.values[0] + d.values[1])));
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;

  const slot = data.length ? plotW / data.length : 0;
  const barW = Math.max(2, Math.min(40, slot * 0.6));
  const every = labelEvery(data.length, plotW);

  const hovered = active === null ? null : data[active];

  return (
    <div className={style.chart}>
      <ul className={style.legend}>
        {series.map((name, i) => (
          <li key={name}>
            <span className={cx(style.swatch, i ? style.series2 : style.series1)} />
            {name}
          </li>
        ))}
      </ul>

      <div ref={ref} className={style.plot} onMouseLeave={() => setActive(null)}>
        <svg width={width} height={HEIGHT} aria-hidden="true">
          {Array.from({ length: ticks + 1 }, (_, t) => {
            const v = (max / ticks) * t;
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

          {data.map((d, i) => {
            const cx0 = PAD.left + slot * i + slot / 2;
            const x = cx0 - barW / 2;
            const [a, b] = d.values;
            const aTop = y(a);
            const bTop = y(a + b);
            const showTop = b > 0 && aTop - bTop > GAP;
            return (
              <g key={d.label} className={cx(active !== null && active !== i && style.dim)}>
                {a > 0 &&
                  (showTop ? (
                    <rect
                      x={x}
                      y={aTop}
                      width={barW}
                      height={y(0) - aTop}
                      className={style.series1}
                    />
                  ) : (
                    <path d={topRounded(x, aTop, barW, y(0) - aTop)} className={style.series1} />
                  ))}
                {showTop && (
                  <path
                    d={topRounded(x, bTop, barW, aTop - bTop - GAP)}
                    className={style.series2}
                  />
                )}
                {i % every === 0 && (
                  <text x={cx0} y={HEIGHT - 8} textAnchor="middle" className={style.axis}>
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Hit targets: the whole column, wider than the bar. */}
        {data.map((d, i) => (
          <button
            key={d.label}
            type="button"
            className={style.hit}
            style={{ left: PAD.left + slot * i, width: slot, top: PAD.top, height: plotH }}
            aria-label={`${d.label}: ${series[0]} ${format(d.values[0])}, ${series[1]} ${format(d.values[1])}`}
            onMouseEnter={() => setActive(i)}
            // Tap: touch screens have no hover, and mobile Safari does not focus buttons.
            onClick={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
          />
        ))}

        {hovered && active !== null && (
          <div
            className={style.tooltip}
            style={{
              left: tooltipLeft(PAD.left + slot * active + slot / 2, width),
              top: Math.max(0, y(hovered.values[0] + hovered.values[1]) - 8)
            }}>
            <strong>{hovered.label}</strong>
            {series.map((name, i) => (
              <span key={name}>
                <i className={cx(style.swatch, i ? style.series2 : style.series1)} />
                {name} <b>{format(hovered.values[i])}</b>
              </span>
            ))}
            <span>
              Total <b>{format(hovered.values[0] + hovered.values[1])}</b>
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default StackedBars;
