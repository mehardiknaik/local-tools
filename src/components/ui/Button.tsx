import type { ButtonHTMLAttributes } from 'react';
import style from './Button.module.scss';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-lg';

export interface ButtonStyleProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Full width. */
  block?: boolean;
}

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: style.sm,
  md: style.md,
  lg: style.lg,
  icon: style.icon,
  'icon-lg': style.iconLg
};

/** Button classes, for elements that look like a button but are not one (e.g. a <Link>). */
export const buttonClass = (
  { variant = 'primary', size = 'md', block }: ButtonStyleProps = {},
  className?: string
) => cx(style.button, style[variant], SIZE_CLASS[size], block && style.block, className);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & ButtonStyleProps;

const Button = ({ variant, size, block, className, type = 'button', ...rest }: ButtonProps) => (
  <button type={type} className={buttonClass({ variant, size, block }, className)} {...rest} />
);

export default Button;
