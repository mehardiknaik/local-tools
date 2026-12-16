import { cx } from '@/components/ui';
import style from './Calc.module.scss';

/**
 * How one total splits into two parts, as one bar with each part's share
 * printed on it. The totals beside it carry the names and amounts, with
 * matching swatches, so it needs no legend.
 */
const SplitBar = ({
  parts
}: {
  parts: [{ name: string; value: number }, { name: string; value: number }];
}) => {
  const total = parts[0].value + parts[1].value;
  if (total <= 0) return null;
  const shares = parts.map((p) => (Math.max(0, p.value) / total) * 100);

  return (
    <div
      className={style.split}
      role="img"
      aria-label={parts.map((p, i) => `${p.name} ${Math.round(shares[i])}%`).join(', ')}>
      {parts.map((p, i) =>
        shares[i] > 0 ? (
          <div
            key={p.name}
            className={cx(style.segment, i ? style.series2 : style.series1)}
            style={{ flexGrow: shares[i] }}>
            {/* Print the share only where it fits. */}
            {shares[i] >= 12 && `${Math.round(shares[i])}%`}
          </div>
        ) : null
      )}
    </div>
  );
};

export default SplitBar;
