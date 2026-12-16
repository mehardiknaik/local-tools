import type { ReactNode } from 'react';
import { Card } from '@/components/ui';
import { formatMoney, formatMoneyShort, type GrowthResult } from '@/lib/finance';
import AreaChart, { type AreaPoint } from './AreaChart';
import SplitBar from './SplitBar';
import { Schedule, Stats, type Stat } from './Results';
import style from './Calc.module.scss';

/** Year 0 then each year: a one-time deposit starts at its amount, a SIP at nothing. */
function toPoints({ rows }: GrowthResult): AreaPoint[] {
  const oneTime = rows.length > 0 && rows[0].invested === rows.at(-1)?.invested;
  const start = oneTime ? rows[0].invested : 0;
  return [
    { label: 'Now', invested: start, value: start },
    ...rows.map((r) => ({ label: `Yr ${r.year}`, invested: r.invested, value: r.value }))
  ];
}

/**
 * Layout of a calculator whose money grows: inputs; totals with the split
 * between paid in and earned; then value against amount invested over time,
 * and the year-by-year table.
 */
const GrowthView = ({
  inputs,
  result,
  labels: [paidIn, earned, total] = ['Invested', 'Returns', 'Total value'],
  head,
  target
}: {
  inputs: ReactNode;
  result: GrowthResult;
  /** Names of the amount paid in, what it earned, and their sum. */
  labels?: [string, string, string];
  /** Shown above the totals, e.g. the answer of a goal calculator. */
  head?: Stat;
  /** Dashed reference line on the chart, e.g. a goal amount. */
  target?: { label: string; value: number };
}) => (
  <div className={style.layout}>
    <Card>{inputs}</Card>

    <Card>
      <Stats
        stats={[
          ...(head ? [head] : []),
          { label: total, value: formatMoney(result.value), main: !head },
          { label: paidIn, value: formatMoney(result.invested), series: 1 },
          { label: earned, value: formatMoney(result.gains), series: 2 }
        ]}
      />
      <SplitBar
        parts={[
          { name: paidIn, value: result.invested },
          { name: earned, value: result.gains }
        ]}
      />
    </Card>

    <Card className={style.wide}>
      <AreaChart
        points={toPoints(result)}
        names={[paidIn, total]}
        format={formatMoney}
        formatAxis={formatMoneyShort}
        target={target}
      />
      <Schedule
        columns={['Year', paidIn, earned, total]}
        rows={result.rows.map((r) => [
          r.year,
          formatMoney(r.invested),
          formatMoney(r.gains),
          formatMoney(r.value)
        ])}
      />
    </Card>
  </div>
);

export default GrowthView;
