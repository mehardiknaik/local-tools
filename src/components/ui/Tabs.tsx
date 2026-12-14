import { useId, type KeyboardEvent, type ReactNode } from 'react';
import style from './Tabs.module.scss';

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  content: ReactNode;
}

/** Accessible tabs: arrow keys move between tabs. */
function Tabs<T extends string>({
  items,
  value,
  onChange,
  label
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const id = useId();
  const active = items.find((item) => item.value === value) ?? items[0];

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const index = items.indexOf(active);
    const next = items[(index + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length];
    onChange(next.value);
    document.getElementById(`${id}-tab-${next.value}`)?.focus();
  };

  return (
    <div>
      <div role="tablist" aria-label={label} className={style.list} onKeyDown={onKeyDown}>
        {items.map((item) => (
          <button
            key={item.value}
            id={`${id}-tab-${item.value}`}
            type="button"
            role="tab"
            aria-selected={item.value === active.value}
            aria-controls={`${id}-panel`}
            tabIndex={item.value === active.value ? 0 : -1}
            className={style.tab}
            onClick={() => onChange(item.value)}>
            {item.label}
          </button>
        ))}
      </div>
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${active.value}`}
        className={style.panel}>
        {active.content}
      </div>
    </div>
  );
}

export default Tabs;
