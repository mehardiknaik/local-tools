import { useMemo, useState } from 'react';
import ToolLayout from '@/components/layout/ToolLayout';
import NumberField from '@/components/calc/NumberField';
import GrowthView from '@/components/calc/GrowthView';
import { getTool } from '@/data/data';
import { formatMoney, sip, sipForGoal } from '@/lib/finance';

const tool = getTool('goal-planner');

const GoalPlanner = () => {
  const [target, setTarget] = useState(5000000);
  const [rate, setRate] = useState(12);
  const [years, setYears] = useState(15);
  const monthly = useMemo(() => sipForGoal(target, rate, years), [target, rate, years]);
  const result = useMemo(() => sip(monthly, rate, years), [monthly, rate, years]);

  return (
    <ToolLayout
      tool={tool}
      footer="Returns are estimates at a fixed rate. Real market returns vary.">
      <GrowthView
        result={result}
        labels={['Invested', 'Returns', 'Goal reached']}
        head={{ label: 'Monthly SIP needed', value: formatMoney(monthly), main: true }}
        target={{ label: 'Goal', value: target }}
        inputs={
          <>
            <NumberField
              label="Goal amount"
              value={target}
              onChange={setTarget}
              min={10000}
              max={1000000000}
              step={10000}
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
              label="Time to goal"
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

export default GoalPlanner;
