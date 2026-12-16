import { useMemo, useState } from 'react';
import ToolLayout from '@/components/layout/ToolLayout';
import NumberField from '@/components/calc/NumberField';
import GrowthView from '@/components/calc/GrowthView';
import { getTool } from '@/data/data';
import { lumpsum } from '@/lib/finance';

const tool = getTool('lumpsum');

const Lumpsum = () => {
  const [amount, setAmount] = useState(100000);
  const [rate, setRate] = useState(12);
  const [years, setYears] = useState(10);
  const result = useMemo(() => lumpsum(amount, rate, years), [amount, rate, years]);

  return (
    <ToolLayout
      tool={tool}
      footer="Returns are estimates at a fixed rate. Real market returns vary.">
      <GrowthView
        result={result}
        inputs={
          <>
            <NumberField
              label="Total investment"
              value={amount}
              onChange={setAmount}
              min={1000}
              max={100000000}
              step={1000}
              prefix="₹"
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
          </>
        }
      />
    </ToolLayout>
  );
};

export default Lumpsum;
