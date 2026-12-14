import { Button, Icon } from '@/components/ui';
import { setTheme, useTheme } from '@/lib/theme';

/** Switches between the light and dark themes. */
export const ThemeToggle = ({ className }: { className?: string }) => {
  const theme = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={() => setTheme(next)}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
    </Button>
  );
};
