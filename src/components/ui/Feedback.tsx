import type { HTMLAttributes, ReactNode } from 'react';
import style from './Feedback.module.scss';
import Icon, { type IconName } from './Icon';
import { cx } from './cx';

export type Tone = 'info' | 'success' | 'warning' | 'error';

const TONE_ICON: Record<Tone, IconName> = {
  info: 'warning',
  success: 'check',
  warning: 'warning',
  error: 'warning'
};

/** Inline message box. Warnings and errors are announced to screen readers. */
export const Notice = ({
  tone = 'info',
  icon,
  onDismiss,
  children
}: {
  tone?: Tone;
  icon?: IconName;
  onDismiss?: () => void;
  children: ReactNode;
}) => (
  <div
    role={tone === 'warning' || tone === 'error' ? 'alert' : 'status'}
    className={cx(style.notice, style[tone])}>
    <Icon name={icon ?? TONE_ICON[tone]} size={18} />
    <p>{children}</p>
    {onDismiss && (
      <button type="button" className={style.dismiss} onClick={onDismiss} aria-label="Dismiss">
        <Icon name="close" size={16} />
      </button>
    )}
  </div>
);

export const Spinner = ({ size = 18 }: { size?: number }) => (
  <span className={style.spinner} style={{ width: size, height: size }} aria-hidden="true" />
);

/** Spinner with a status message. */
export const Waiting = ({ children }: { children: ReactNode }) => (
  <p className={style.waiting} role="status">
    <Spinner /> {children}
  </p>
);

export const Progress = ({
  value,
  small,
  label
}: {
  /** 0 to 1. */
  value: number;
  small?: boolean;
  label?: string;
}) => {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      className={cx(style.progress, small && style.progressSm)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}>
      <div className={style.progressBar} style={{ width: `${pct}%` }} />
    </div>
  );
};

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning';

const BADGE_TONE: Record<BadgeTone, string | undefined> = {
  neutral: undefined,
  primary: style.badgePrimary,
  success: style.badgeSuccess,
  warning: style.badgeWarning
};

export const Badge = ({
  tone = 'neutral',
  className,
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) => (
  <span className={cx(style.badge, BADGE_TONE[tone], className)} {...rest} />
);
