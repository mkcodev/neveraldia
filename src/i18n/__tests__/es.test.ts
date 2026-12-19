import { CATEGORIES, UNITS, ZONES } from '@/db/enums';
import { es } from '../es';

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (value && typeof value === 'object')
    Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}

describe('es strings', () => {
  it('has the four main tabs', () => {
    expect(es.tabs).toEqual({
      inventory: 'Inventario',
      shopping: 'Lista',
      recipes: 'Recetas',
      settings: 'Ajustes',
      expiring: 'Caducan',
    });
  });

  it('has no empty strings', () => {
    const strings = collectStrings(es);
    expect(strings.length).toBeGreaterThan(0);
    expect(strings.every((s) => s.trim().length > 0)).toBe(true);
  });

  it('labels every zone, unit and category', () => {
    expect(Object.keys(es.zones).sort()).toEqual([...ZONES].sort());
    expect(Object.keys(es.units).sort()).toEqual([...UNITS].sort());
    expect(Object.keys(es.categories).sort()).toEqual([...CATEGORIES].sort());
  });
});
