import { useMemo, useState } from 'react';
import { Button } from '@/components/ui';
import ToolLayout from '@/components/layout/ToolLayout';
import NumberField from '@/components/calc/NumberField';
import GrowthView from '@/components/calc/GrowthView';
import { getTool } from '@/data/data';
import { COMPOUNDING, compound, type Compounding } from '@/lib/finance';
import style from '@/components/calc/Calc.module.scss';

const tool = getTool('compound-interest');

const CompoundInterest = () => {
  const [principal, setPrincipal] = useState(100000);
  const [rate, setRate] = useState(8);
  const [years, setYears] = useState(10);
  const [frequency, setFrequency] = useState<Compounding>('Yearly');
  const result = useMemo(
    () => compound(principal, rate, years, COMPOUNDING[frequency]),
    [principal, rate, years, frequency]
  );

  return (
    <ToolLayout tool={tool}>
      <GrowthView
        result={result}
        labels={['Principal', 'Interest', 'Total value']}
        inputs={
          <>
            <NumberField
              label="Principal amount"
              value={principal}
              onChange={setPrincipal}
              min={1000}
              max={100000000}
              step={1000}
              prefix="₹"
            />
            <NumberField
              label="Interest rate (yearly)"
              value={rate}
              onChange={setRate}
              min={0.1}
              max={30}
              step={0.1}
              suffix="%"
            />
            <NumberField
              label="Time period"
              value={years}
              onChange={setYears}
              min={1}
              max={40}
              suffix="yr"
            />
            <div role="group" aria-label="Compounding" className={style.numberField}>
              <span className={style.numberHead}>Compounding</span>
              <div className={style.selectRow}>
                {(Object.keys(COMPOUNDING) as Compounding[]).map((f) => (
                  <Button
                    key={f}
                    size="sm"
                    variant={f === frequency ? 'primary' : 'secondary'}
                    aria-pressed={f === frequency}
                    onClick={() => setFrequency(f)}>
                    {f}
                  </Button>
                ))}
              </div>
            </div>
          </>
        }
      />
    </ToolLayout>
  );
};

export default CompoundInterest;
