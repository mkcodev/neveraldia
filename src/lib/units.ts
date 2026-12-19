import type { Unit } from '@/db/enums';

type Family = 'count' | 'mass' | 'volume';

const FAMILY: Record<Unit, Family> = {
  ud: 'count',
  g: 'mass',
  kg: 'mass',
  ml: 'volume',
  l: 'volume',
};
/** Factor to the base unit of the family (ud, g, ml). */
const TO_BASE: Record<Unit, number> = { ud: 1, g: 1, kg: 1000, ml: 1, l: 1000 };

export function areConvertible(a: Unit, b: Unit): boolean {
  return FAMILY[a] === FAMILY[b];
}

/** Converts `value` between units of the same family; returns `null` when they are not convertible. */
export function convert(value: number, from: Unit, to: Unit): number | null {
  if (!areConvertible(from, to)) return null;
  return (value * TO_BASE[from]) / TO_BASE[to];
}
