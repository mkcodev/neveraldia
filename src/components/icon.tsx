import { Platform } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** Stroke icons from the approved artboard (24×24 viewBox, stroke 2). */
const PATHS = {
  search: ['M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z', 'm20 20-3.5-3.5'],
  scan: [
    'M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M8 8v8M11 8v8M14 8v8M17 8v8',
  ],
  plus: ['M12 5v14M5 12h14'],
  close: ['M6 6l12 12M18 6 6 18'],
  fridge: [
    'M8 2.5h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z',
    'M6 9.5h12M9 5.5v2M9 12.5v3',
  ],
  snow: ['M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11M9 3.5l3 2 3-2M9 20.5l3-2 3 2'],
  jar: [
    'M8 3h8v3H8zM7 6h10a1 1 0 0 1 1 1v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7a1 1 0 0 1 1-1zM6 11h12',
  ],
  all: ['M4 6h16M4 12h16M4 18h16'],
  clock: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', 'M12 7v5l3 2'],
  expired: ['M8 3h8l5 5v8l-5 5H8l-5-5V8zM9 9l6 6M15 9l-6 6'],
  check: ['m5 12.5 4.5 4.5L19 7.5'],
  minus: ['M6 12h12'],
  chevronRight: ['m9 6 6 6-6 6'],
  chevronLeft: ['m15 6-6 6 6 6'],
  cart: [
    'M10.5 20a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM19.5 20a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z',
    'M3 4h2.5l2.2 11h11l2-8H7',
  ],
  utensils: ['M7 3v8a2 2 0 0 0 2 2v8M11 3v8a2 2 0 0 1-2 2M17 21V3c-2 1.5-3 4-3 7v3h3'],
  gear: [
    'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    'M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
  ],
  chat: ['M4 5h16v11H9l-5 4z'],
  sliders: [
    'M4 7h10M18 7h2M4 17h4M12 17h8',
    'M18 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM12 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  ],
  trash: ['M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13'],
  pen: ['M4 20h4L19 9l-4-4L4 16zM13 7l4 4'],
  alert: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', 'M12 7.5v5.5M12 16.5v.01'],
  camera: [
    'M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z',
    'M15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z',
  ],
  sparkles: [
    'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
  ],
  undo: ['M9 14 4 9l5-5', 'M4 9h11a5 5 0 0 1 0 10h-3'],
} as const;

export type IconName = keyof typeof PATHS;

type Props = { name: IconName; size?: number; color: string };

/** Decorative icon: hidden from screen readers; pair it with visible text or an a11y label. */
// `importantForAccessibility` is native only; on web it leaks to the DOM as an unknown prop.
const HIDDEN_FROM_READERS =
  Platform.OS === 'web'
    ? ({ 'aria-hidden': true } as const)
    : ({ importantForAccessibility: 'no-hide-descendants' } as const);

export function Icon({ name, size = 20, color }: Props) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
      {...HIDDEN_FROM_READERS}
      pointerEvents="none">
      {PATHS[name].map((d) => (
        <Path key={d} d={d} />
      ))}
    </Svg>
  );
}

/** Icon of each storage zone (always shown next to its name). */
export const ZONE_ICONS = {
  fridge: 'fridge',
  freezer: 'snow',
  pantry: 'jar',
} as const satisfies Record<string, IconName>;

/** Icon of each expiry state (always shown next to its text). */
export const EXPIRY_ICONS = {
  expired: 'expired',
  today: 'clock',
  soon: 'clock',
  ok: 'check',
  none: 'minus',
} as const satisfies Record<string, IconName>;
