import {
  useEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes
} from 'react';
import style from './Form.module.scss';
import Button from './Button';
import Icon from './Icon';
import { cx } from './cx';

export const Field = ({
  label,
  hint,
  htmlFor,
  children
}: {
  label: ReactNode;
  hint?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
}) => (
  <div className={style.field}>
    <label className={style.label} htmlFor={htmlFor}>
      {label}
    </label>
    {children}
    {hint && <span className={style.hint}>{hint}</span>}
  </div>
);

type MonoProp = { mono?: boolean };

export const Input = ({
  className,
  mono,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & MonoProp) => (
  <input className={cx(style.control, mono && style.mono, className)} {...rest} />
);

export const Textarea = ({
  className,
  mono,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & MonoProp) => (
  <textarea
    className={cx(style.control, style.textarea, mono && style.mono, className)}
    {...rest}
  />
);

export const Switch = ({
  label,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: ReactNode }) => (
  <label className={style.switch}>
    <input type="checkbox" role="switch" {...rest} />
    {label}
  </label>
);

/** Copy text to the clipboard; `copied` is true for two seconds after. */
export function useCopy() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };
  return { copied, copy };
}

/** Read-only value with a Copy button. */
export const CopyField = ({
  value,
  label,
  rows
}: {
  value: string;
  label: string;
  rows?: number;
}) => {
  const { copied, copy } = useCopy();
  return (
    <div className={style.row}>
      {rows ? (
        <Textarea
          readOnly
          mono
          aria-label={label}
          value={value}
          rows={rows}
          onFocus={(e) => e.currentTarget.select()}
        />
      ) : (
        <Input
          readOnly
          mono
          aria-label={label}
          value={value}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
      <Button variant="secondary" size="sm" onClick={() => void copy(value)}>
        <Icon name={copied ? 'check' : 'copy'} size={14} />
        {copied ? 'Copied' : 'Copy'}
      </Button>
    </div>
  );
};
