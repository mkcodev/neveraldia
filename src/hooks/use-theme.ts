import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/theme';

export function useTheme() {
  const scheme = useColorScheme();
  return Colors[scheme === 'dark' ? 'dark' : 'light'];
}
