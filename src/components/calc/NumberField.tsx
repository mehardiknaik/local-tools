import { useId, useState } from 'react';
import style from './Calc.module.scss';

/**
 * A number typed in a box or set with a slider. The box may hold any value
 * while typing; on blur it is clamped to [min, max].
 */
const NumberField = ({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  prefix,
  suffix
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  prefix?: string;
  suffix?: string;
}) => {
  const id = useId();
  const [text, setText] = useState(String(value));
  const [synced, setSynced] = useState(value);

  // Follow changes made by the slider (adjusting state while rendering).
  if (value !== synced) {
    setSynced(value);
    if (Number(text) !== value) setText(String(value));
  }

  const clamp = (n: number) => Math.min(max, Math.max(min, Number.isFinite(n) ? n : min));

  return (
    <div className={style.numberField}>
      <div className={style.numberHead}>
        <label htmlFor={id}>{label}</label>
        <div className={style.numberBox}>
          {prefix && <span aria-hidden="true">{prefix}</span>}
          <input
            id={id}
            type="number"
            inputMode="decimal"
            min={min}
            max={max}
            step={step}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              const n = Number(e.target.value);
              if (e.target.value !== '' && n >= min && n <= max) onChange(n);
            }}
            onBlur={() => {
              const n = clamp(Number(text));
              setText(String(n));
              onChange(n);
            }}
          />
          {suffix && <span aria-hidden="true">{suffix}</span>}
        </div>
      </div>
      <input
        type="range"
        aria-label={label}
        className={style.slider}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
};

export default NumberField;
