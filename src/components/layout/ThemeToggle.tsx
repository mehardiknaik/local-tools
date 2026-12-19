import { Button, Icon, type IconName } from '@/components/ui';
import { setTheme, type ThemePreference, useTheme, useThemePreference } from '@/lib/theme';

/** Each choice, the next one in the cycle, its icon and its label. */
const CYCLE: Record<ThemePreference, { next: ThemePreference; icon: IconName; label: string }> = {
  auto: { next: 'light', icon: 'auto', label: 'System theme' },
  light: { next: 'dark', icon: 'sun', label: 'Light theme' },
  dark: { next: 'auto', icon: 'moon', label: 'Dark theme' }
};

/** Cycles the theme: system, light, dark. */
export const ThemeToggle = ({ className }: { className?: string }) => {
  // Keeps the theme-color meta tag in step with the system while on 'auto'.
  useTheme();
  const pref = useThemePreference();
  const { next, icon, label } = CYCLE[pref];
  const text = `${label}. Switch to ${CYCLE[next].label.toLowerCase()}`;
  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-label={text}
      title={text}
      onClick={() => setTheme(next)}>
      <Icon name={icon} size={18} />
    </Button>
  );
};
