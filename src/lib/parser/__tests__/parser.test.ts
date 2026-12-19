import { nameVariants, parseText, singularize } from '..';

const one = (text: string) => {
  const r = parseText(text);
  expect(r.status).toBe('ok');
  expect(r.items).toHaveLength(1);
  return r.items[0];
};

describe('parseText: the headline example', () => {
  it('handles "he gastado 2 yogures y media barra de pan"', () => {
    const r = parseText('he gastado 2 yogures y media barra de pan');
    expect(r.status).toBe('ok');
    expect(
      r.items.map(({ action, name, quantity, unit }) => ({ action, name, quantity, unit })),
    ).toEqual([
      { action: 'consumed', name: 'yogur', quantity: 2, unit: 'ud' },
      { action: 'consumed', name: 'pan', quantity: 0.5, unit: 'ud' },
    ]);
  });
});

describe('actions', () => {
  it.each([
    ['he comprado leche', 'added'],
    ['compré 3 manzanas', 'added'],
    ['añade huevos', 'added'],
    ['me he comido el yogur', 'consumed'],
    ['gasté el jamón', 'consumed'],
    ['congela el pollo', 'frozen'],
    ['he congelado 500 g de pollo', 'frozen'],
    ['tiré la lechuga', 'thrown'],
    ['tira el queso', 'thrown'],
  ])('%s -> %s', (text, action) => {
    expect(one(text).action).toBe(action);
  });
  it('lets a later segment switch the action', () => {
    const r = parseText('gasté 2 yogures y tiré el jamón');
    expect(r.items.map((i) => [i.action, i.name])).toEqual([
      ['consumed', 'yogur'],
      ['thrown', 'jamon'],
    ]);
  });
  it('inherits the action across commas', () => {
    const r = parseText('he comprado leche, pan y 6 huevos');
    expect(r.items.map((i) => [i.action, i.name, i.quantity])).toEqual([
      ['added', 'leche', 1],
      ['added', 'pan', 1],
      ['added', 'huevo', 6],
    ]);
  });
});

describe('quantities and units', () => {
  it.each([
    ['compré 2 kilos de arroz', 2, 'kg', 'arroz'],
    ['compré 1,5 kg de patatas', 1.5, 'kg', 'patata'],
    ['compré 1.5 l de leche', 1.5, 'l', 'leche'],
    ['compré 500g de pollo', 500, 'g', 'pollo'],
    ['compré 750 ml de zumo', 750, 'ml', 'zumo'],
    ['compré 33 cl de cerveza', 330, 'ml', 'cerveza'],
    ['compré medio kilo de queso', 0.5, 'kg', 'queso'],
    ['compré medio litro de leche', 0.5, 'l', 'leche'],
    ['compré un cuarto de kilo de jamón', 0.25, 'kg', 'jamon'],
    ['compré una docena de huevos', 12, 'ud', 'huevo'],
    ['compré media docena de huevos', 6, 'ud', 'huevo'],
    ['compré un par de yogures', 2, 'ud', 'yogur'],
    ['compré tres latas de atún', 3, 'ud', 'atun'],
    ['compré una botella de aceite', 1, 'ud', 'aceite'],
    ['compré dos paquetes de pasta', 2, 'ud', 'pasta'],
    ['compré kilo de tomates', 1, 'kg', 'tomate'],
  ])('%s', (text, quantity, unit, name) => {
    const item = one(text);
    expect({ quantity: item.quantity, unit: item.unit, name: item.name }).toEqual({
      quantity,
      unit,
      name,
    });
    expect(item.quantityAssumed).toBe(false);
  });
  it('assumes 1 ud and flags it when no amount is given', () => {
    const item = one('tiré el jamón');
    expect(item).toMatchObject({ quantity: 1, unit: 'ud', quantityAssumed: true });
  });
  it('treats "una lechuga" as an explicit 1', () => {
    expect(one('tiré una lechuga').quantityAssumed).toBe(false);
  });
});

describe('names', () => {
  it('drops articles and trailing time words', () => {
    expect(one('he gastado los yogures hoy').name).toBe('yogur');
    expect(one('compré la leche entera ayer').name).toBe('leche entera');
  });
  it('is accent and case insensitive', () => {
    expect(one('COMPRÉ JAMÓN SERRANO').name).toBe('jamon serrano');
  });
  it('singularizes with rules and exceptions', () => {
    expect(singularize('yogures')).toBe('yogur');
    expect(singularize('huevos')).toBe('huevo');
    expect(singularize('lapices')).toBe('lapiz');
    expect(singularize('papas')).toBe('patata');
    expect(singularize('arroz')).toBe('arroz');
  });
  it('offers variants for matching the catalogue', () => {
    expect(nameVariants('huevo')).toEqual(['huevo', 'huevos']);
    expect(nameVariants('yogur')).toEqual(['yogur', 'yogures']);
  });
});

describe('unknown, partial and broken input', () => {
  it.each(['', '   ', '¿¿??', 'hola qué tal', '2 yogures', 'he comprado', 'tiré'])(
    '"%s" is unknown',
    (text) => {
      expect(parseText(text)).toMatchObject({ status: 'unknown', items: [] });
    },
  );
  it('reports what it could not read as partial', () => {
    const r = parseText('compré leche y hola qué tal');
    expect(r.status).toBe('partial');
    expect(r.items.map((i) => i.name)).toEqual(['leche']);
    expect(r.unrecognized).toEqual(['hola que tal']);
  });
  it('never throws on odd characters or very long input', () => {
    expect(() => parseText('compré ' + 'leche, '.repeat(500))).not.toThrow();
    expect(() => parseText('💥💥 compré \u0000 leche')).not.toThrow();
  });
  it('is ambiguous-safe: amount without a product is not an item', () => {
    expect(parseText('he gastado 2').status).toBe('unknown');
  });
});
