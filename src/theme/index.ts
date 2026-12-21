/**
 * Design tokens (see design/system.md, approved artboard 04 "Zonas y días").
 * Every text/background pair keeps a contrast ratio of at least 4.5:1 (WCAG AA).
 * Never rely on colour alone to convey state: pair it with text and an icon.
 */

import type { Zone } from '@/db/enums';

export const Colors = {
  light: {
    background: '#F5F8F6',
    surface: '#FFFFFF',
    surfaceMuted: '#E8EFEB',
    text: '#13201A',
    textSecondary: '#4B5A53',
    primary: '#0C6E52',
    onPrimary: '#FFFFFF',
    border: '#D5DFDA',
    tabBackground: '#FFFFFF',
    tabActive: '#CDEBDF',
    tabActiveText: '#0A4D3A',
    /** @deprecated use `surfaceMuted`; kept until every screen is migrated (#29). */
    backgroundElement: '#E8EFEB',
    /** @deprecated use `tabActive`; kept until every screen is migrated (#29). */
    backgroundSelected: '#CDEBDF',
  },
  dark: {
    background: '#0D1311',
    surface: '#151D1A',
    surfaceMuted: '#1F2925',
    text: '#E7F0EC',
    textSecondary: '#A1B2AA',
    primary: '#5FD3AC',
    onPrimary: '#06251B',
    border: '#26322D',
    tabBackground: '#121916',
    tabActive: '#1E4537',
    tabActiveText: '#BDF2DE',
    /** @deprecated use `surfaceMuted`; kept until every screen is migrated (#29). */
    backgroundElement: '#1F2925',
    /** @deprecated use `tabActive`; kept until every screen is migrated (#29). */
    backgroundSelected: '#1E4537',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export type ColorScheme = keyof typeof Colors;

export type ExpiryKind = 'expired' | 'today' | 'soon' | 'ok' | 'none';
type Pair = { bg: string; fg: string };

/** Expiry state colours. `today` and `soon` share colours and differ by text. */
export const ExpiryColors: Record<ColorScheme, Record<ExpiryKind, Pair>> = {
  light: {
    expired: { bg: '#FCE6E3', fg: '#9B1C14' },
    today: { bg: '#FFEFC9', fg: '#6E4500' },
    soon: { bg: '#FFEFC9', fg: '#6E4500' },
    ok: { bg: '#DFF2E6', fg: '#185C35' },
    none: { bg: '#ECEEF1', fg: '#454B55' },
  },
  dark: {
    expired: { bg: '#46201C', fg: '#FFB8AE' },
    today: { bg: '#3F2F0C', fg: '#FFD27D' },
    soon: { bg: '#3F2F0C', fg: '#FFD27D' },
    ok: { bg: '#163525', fg: '#93DCB2' },
    none: { bg: '#2A2E33', fg: '#BFC5CC' },
  },
};

export type ZoneKey = Zone;
type ZonePair = { color: string; tint: string };

/** Zone accent (`color`) and soft background (`tint`). Always shown with name and icon. */
export const ZoneColors: Record<ColorScheme, Record<ZoneKey, ZonePair>> = {
  light: {
    fridge: { color: '#2563C9', tint: '#E3ECFB' },
    freezer: { color: '#0E7490', tint: '#DDF1F6' },
    pantry: { color: '#9A5B0A', tint: '#F8ECD9' },
  },
  dark: {
    fridge: { color: '#8CB4FF', tint: '#1B2A45' },
    freezer: { color: '#6FD0E6', tint: '#123540' },
    pantry: { color: '#F0B766', tint: '#3A2A12' },
  },
};

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  twoHalf: 12,
  three: 16,
  threeHalf: 20,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  xs: 7,
  sm: 12,
  md: 14,
  lg: 16,
  xl: 18,
  xxl: 20,
  pill: 999,
} as const;

/** Type scale (system font). Numbers use `tabularNums`. */
export const Typography = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.6 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  dayNumber: { fontSize: 18, lineHeight: 20, fontWeight: '800' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  section: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
  callout: { fontSize: 14, lineHeight: 19, fontWeight: '600' },
  meta: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  overline: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  tabLabel: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  caption: { fontSize: 11, lineHeight: 13, fontWeight: '700' },
} as const;

export const tabularNums = { fontVariant: ['tabular-nums'] } as const;

export const Shadows = {
  segment: {
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  floating: {
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
} as const;

/** Opacity of pressed buttons and rows. */
export const PRESSED_OPACITY = 0.7;

/** Minimum touch target size in dp (accessibility). */
export const MIN_TOUCH_TARGET = 44;
export const ROW_MIN_HEIGHT = 64;
/** Height of the floating add bar; lists add it as bottom padding. */
export const ADD_BAR_HEIGHT = 64;

/** Extra bottom padding so content is not hidden behind the tab bar. */
export const BottomTabInset = 80;
export const MaxContentWidth = 800;
