import { useMemo, useState } from 'react';
import ToolLayout from '@/components/layout/ToolLayout';
import NumberField from '@/components/calc/NumberField';
import GrowthView from '@/components/calc/GrowthView';
import { getTool } from '@/data/data';
import { fixedDeposit } from '@/lib/finance';

const tool = getTool('fd');

const Fd = () => {
  const [amount, setAmount] = useState(100000);
  const [rate, setRate] = useState(7);
  const [years, setYears] = useState(5);
  const result = useMemo(() => fixedDeposit(amount, rate, years), [amount, rate, years]);

  return (
    <ToolLayout
      tool={tool}
      footer="Interest compounded quarterly, before tax. Check your bank's rate and terms.">
      <GrowthView
        result={result}
        labels={['Deposit', 'Interest', 'Maturity value']}
        inputs={
          <>
            <NumberField
              label="Deposit amount"
              value={amount}
              onChange={setAmount}
              min={1000}
              max={100000000}
              step={1000}
              prefix="₹"
            />
            <NumberField
              label="Interest rate (yearly)"
              value={rate}
              onChange={setRate}
              min={1}
              max={15}
              step={0.05}
              suffix="%"
            />
            <NumberField
              label="Time period"
              value={years}
              onChange={setYears}
              min={1}
              max={10}
              suffix="yr"
            />
          </>
        }
      />
    </ToolLayout>
  );
};

export default Fd;
