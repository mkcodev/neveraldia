import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors, ExpiryColors, ZoneColors, type ColorScheme } from '@/theme';

function useScheme(): ColorScheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

/** Base colours for the current colour scheme. */
export function useTheme() {
  return Colors[useScheme()];
}

/** Expiry state and zone colours for the current colour scheme. */
export function usePalette() {
  const scheme = useScheme();
  return { expiry: ExpiryColors[scheme], zones: ZoneColors[scheme] };
}
