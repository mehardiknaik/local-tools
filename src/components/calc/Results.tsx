import type { ReactNode } from 'react';
import { cx } from '@/components/ui';
import style from './Calc.module.scss';

export interface Stat {
  label: string;
  value: string;
  /** Chart series the stat matches, shown as a swatch. */
  series?: 1 | 2;
  /** The headline figure: shown larger. */
  main?: boolean;
}

/** The totals of a calculator. */
export const Stats = ({ stats }: { stats: Stat[] }) => (
  <dl className={style.stats}>
    {stats.map((s) => (
      <div key={s.label} className={cx(style.stat, s.main && style.main)}>
        <dt>
          {s.series && (
            <span className={cx(style.swatch, s.series === 1 ? style.series1 : style.series2)} />
          )}
          {s.label}
        </dt>
        <dd>{s.value}</dd>
      </div>
    ))}
  </dl>
);

/** Year-by-year table, collapsed by default. */
export const Schedule = ({ columns, rows }: { columns: string[]; rows: ReactNode[][] }) => (
  <details className={style.schedule}>
    <summary>Year-by-year breakdown</summary>
    <div className={style.tableWrap}>
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, r) => (
            <tr key={r}>
              {cells.map((cell, c) =>
                c === 0 ? (
                  <th key={c} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={c}>{cell}</td>
                )
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </details>
);
