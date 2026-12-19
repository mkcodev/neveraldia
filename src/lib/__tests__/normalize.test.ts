import { normalizeName } from '../normalize';
import { areConvertible, convert } from '../units';

describe('normalizeName', () => {
  it('lowercases, strips accents and collapses spaces', () => {
    expect(normalizeName('  Jamón   Serrano ')).toBe('jamon serrano');
  });
  it('drops punctuation', () => {
    expect(normalizeName('Leche (entera), 1L!')).toBe('leche entera 1l');
  });
  it('folds ñ to n and is idempotent', () => {
    expect(normalizeName(normalizeName('Piña Colada'))).toBe(normalizeName('Piña Colada'));
  });
});

describe('units', () => {
  it('converts within a family', () => {
    expect(convert(1.5, 'kg', 'g')).toBe(1500);
    expect(convert(500, 'ml', 'l')).toBe(0.5);
  });
  it('refuses to convert across families', () => {
    expect(convert(1, 'ud', 'g')).toBeNull();
    expect(areConvertible('l', 'kg')).toBe(false);
  });
});
