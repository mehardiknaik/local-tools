import { useMemo, useState } from 'react';
import { Card } from '@/components/ui';
import ToolLayout from '@/components/layout/ToolLayout';
import NumberField from '@/components/calc/NumberField';
import StackedBars from '@/components/calc/StackedBars';
import SplitBar from '@/components/calc/SplitBar';
import { Schedule, Stats } from '@/components/calc/Results';
import { getTool } from '@/data/data';
import { emi, formatMoney, formatMoneyShort } from '@/lib/finance';
import style from '@/components/calc/Calc.module.scss';

const tool = getTool('emi');

const Emi = () => {
  const [loan, setLoan] = useState(2500000);
  const [rate, setRate] = useState(8.5);
  const [years, setYears] = useState(20);
  const result = useMemo(() => emi(loan, rate, years), [loan, rate, years]);

  return (
    <ToolLayout tool={tool}>
      <div className={style.layout}>
        <Card>
          <NumberField
            label="Loan amount"
            value={loan}
            onChange={setLoan}
            min={10000}
            max={100000000}
            step={10000}
            prefix="₹"
          />
          <NumberField
            label="Interest rate (yearly)"
            value={rate}
            onChange={setRate}
            min={0}
            max={30}
            step={0.05}
            suffix="%"
          />
          <NumberField
            label="Loan tenure"
            value={years}
            onChange={setYears}
            min={1}
            max={30}
            suffix="yr"
          />
        </Card>

        <Card>
          <Stats
            stats={[
              { label: 'Monthly EMI', value: formatMoney(result.emi), main: true },
              { label: 'Principal', value: formatMoney(loan), series: 1 },
              { label: 'Total interest', value: formatMoney(result.totalInterest), series: 2 },
              { label: 'Total payment', value: formatMoney(result.totalPaid) }
            ]}
          />
          <SplitBar
            parts={[
              { name: 'Principal', value: loan },
              { name: 'Interest', value: result.totalInterest }
            ]}
          />
        </Card>

        <Card className={style.wide}>
          <StackedBars
            series={['Principal paid', 'Interest paid']}
            data={result.rows.map((r) => ({
              label: `Yr ${r.year}`,
              values: [r.principal, r.interest]
            }))}
            format={formatMoney}
            formatAxis={formatMoneyShort}
          />
          <Schedule
            columns={['Year', 'Principal', 'Interest', 'Balance']}
            rows={result.rows.map((r) => [
              r.year,
              formatMoney(r.principal),
              formatMoney(r.interest),
              formatMoney(r.balance)
            ])}
          />
        </Card>
      </div>
    </ToolLayout>
  );
};

export default Emi;
