import { useMemo, useState } from 'react';
import ToolLayout from '@/components/layout/ToolLayout';
import NumberField from '@/components/calc/NumberField';
import GrowthView from '@/components/calc/GrowthView';
import { getTool } from '@/data/data';
import { formatMoney, sip } from '@/lib/finance';

const tool = getTool('step-up-sip');

const StepUpSip = () => {
  const [monthly, setMonthly] = useState(10000);
  const [stepUp, setStepUp] = useState(10);
  const [rate, setRate] = useState(12);
  const [years, setYears] = useState(10);
  const result = useMemo(() => sip(monthly, rate, years, stepUp), [monthly, rate, years, stepUp]);
  const lastMonthly = monthly * (1 + stepUp / 100) ** (years - 1);

  return (
    <ToolLayout
      tool={tool}
      footer="Returns are estimates at a fixed rate. Real market returns vary.">
      <GrowthView
        result={result}
        inputs={
          <>
            <NumberField
              label="Starting monthly investment"
              value={monthly}
              onChange={setMonthly}
              min={500}
              max={1000000}
              step={500}
              prefix="₹"
            />
            <NumberField
              label="Yearly step-up"
              value={stepUp}
              onChange={setStepUp}
              min={0}
              max={50}
              step={1}
              suffix="%"
            />
            <NumberField
              label="Expected return (yearly)"
              value={rate}
              onChange={setRate}
              min={1}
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
            <p>
              Monthly investment in the last year: <strong>{formatMoney(lastMonthly)}</strong>
            </p>
          </>
        }
      />
    </ToolLayout>
  );
};

export default StepUpSip;
