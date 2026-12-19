/**
 * Colour tokens for light and dark mode. Text/background pairs keep a contrast
 * ratio of at least 4.5:1 (WCAG AA). Never rely on colour alone to convey state.
 */

export const Colors = {
  light: {
    text: '#000000',
    textSecondary: '#52565E',
    background: '#FFFFFF',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    primary: '#0B63CE',
    border: '#D0D3D9',
  },
  dark: {
    text: '#FFFFFF',
    textSecondary: '#B0B4BA',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    primary: '#6CB0FF',
    border: '#3A3D42',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export type ColorScheme = keyof typeof Colors;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** Minimum touch target size in dp (accessibility). */
export const MIN_TOUCH_TARGET = 44;

/** Extra bottom padding so content is not hidden behind the tab bar. */
export const BottomTabInset = 80;
export const MaxContentWidth = 800;
