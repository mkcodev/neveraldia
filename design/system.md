# Neveraldia design system — current state (baseline)

Status: **baseline captured from code**. These are the tokens the app uses today (Expo template defaults). The redesign (issue #29) will replace them; the chosen direction will be recorded here once approved.

## Colors — light

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `text` | `#000000` | Primary text | `src/theme/index.ts` |
| `textSecondary` | `#52565E` | Secondary text, metadata | `src/theme/index.ts` |
| `background` | `#FFFFFF` | Screen background | `src/theme/index.ts` |
| `backgroundElement` | `#F0F0F3` | Rows, chips, inputs | `src/theme/index.ts` |
| `backgroundSelected` | `#E0E1E6` | Selected chip / pressed | `src/theme/index.ts` |
| `primary` | `#0B63CE` | Actions, links | `src/theme/index.ts` |
| `border` | `#D0D3D9` | Dividers, input borders | `src/theme/index.ts` |

## Colors — dark

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `text` | `#FFFFFF` | Primary text | `src/theme/index.ts` |
| `textSecondary` | `#B0B4BA` | Secondary text | `src/theme/index.ts` |
| `background` | `#000000` | Screen background | `src/theme/index.ts` |
| `backgroundElement` | `#212225` | Rows, chips, inputs | `src/theme/index.ts` |
| `backgroundSelected` | `#2E3135` | Selected / pressed | `src/theme/index.ts` |
| `primary` | `#6CB0FF` | Actions, links | `src/theme/index.ts` |
| `border` | `#3A3D42` | Dividers | `src/theme/index.ts` |

## Typography

System font (no custom family declared). Text variants live in `src/components/themed-text.tsx`.

## Spacing

| Token | Value | Source |
| --- | --- | --- |
| `half` | `2` | `src/theme/index.ts` |
| `one` | `4` | `src/theme/index.ts` |
| `two` | `8` | `src/theme/index.ts` |
| `three` | `16` | `src/theme/index.ts` |
| `four` | `24` | `src/theme/index.ts` |
| `five` | `32` | `src/theme/index.ts` |
| `six` | `64` | `src/theme/index.ts` |

## Layout and accessibility constants

| Token | Value | Source |
| --- | --- | --- |
| `MIN_TOUCH_TARGET` | `44` | `src/theme/index.ts` |
| `BottomTabInset` | `80` | `src/theme/index.ts` |
| `MaxContentWidth` | `800` | `src/theme/index.ts` |

## Radius, shadows, motion

None defined as tokens today.

## Component rules (fixed, from CLAUDE.md)

- Contrast AA (4.5:1 text, 3:1 large text and state indicators).
- Touch targets ≥ 44 px.
- State never conveyed by color alone (expiry chips carry text + icon).
- Light and dark mode; empty, loading and error states on every list.
