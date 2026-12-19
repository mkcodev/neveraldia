import {
  fetchOffProduct,
  isValidBarcode,
  mapCategory,
  mapQuantity,
  parseOffResponse,
  resetRateLimit,
  USER_AGENT,
} from '../openfoodfacts';

// Trimmed copies of real responses (fields requested by the client).
const NUTELLA = {
  code: '3017620422003',
  product: {
    brands: 'Ferrero, Nutella',
    categories_tags: ['en:breakfasts', 'en:spreads', 'en:chocolate-spreads'],
    code: '3017620422003',
    product_name: 'Nutella',
    product_name_es: 'Nutella',
    product_quantity: 400,
    product_quantity_unit: 'g',
  },
  status: 1,
};
const COLA = {
  code: '5449000000996',
  product: {
    brands: 'COCA-COLA SERVICES SA/NV',
    categories_tags: ['en:beverages', 'en:sodas', 'en:colas'],
    product_name: 'Coca-Cola Original',
    product_quantity: 330,
    product_quantity_unit: 'ml',
  },
  status: 1,
};
const NOT_FOUND = { code: '8410188012221', status: 0, status_verbose: 'product not found' };

describe('parseOffResponse', () => {
  it('maps a found product', () => {
    expect(parseOffResponse(NUTELLA, '3017620422003')).toEqual({
      kind: 'found',
      product: {
        barcode: '3017620422003',
        name: 'Nutella',
        brand: 'Ferrero',
        category: 'snacks_sweets',
        quantity: 400,
        unit: 'g',
      },
    });
  });
  it('maps drinks and ml', () => {
    const r = parseOffResponse(COLA, '5449000000996');
    expect(r).toMatchObject({
      kind: 'found',
      product: { category: 'drinks', quantity: 330, unit: 'ml' },
    });
  });
  it('reports not found', () => {
    expect(parseOffResponse(NOT_FOUND, '8410188012221')).toEqual({ kind: 'not_found' });
  });
  it('treats a product without a name as not found', () => {
    expect(parseOffResponse({ status: 1, product: { code: '1' } }, '1')).toEqual({
      kind: 'not_found',
    });
  });
  it('rejects malformed payloads without throwing', () => {
    expect(parseOffResponse(null, '1')).toEqual({ kind: 'error', reason: 'invalid' });
    expect(parseOffResponse({ status: 'x' }, '1')).toEqual({ kind: 'error', reason: 'invalid' });
  });
});

describe('mapCategory / mapQuantity', () => {
  it('falls back to other', () => {
    expect(mapCategory(undefined)).toBe('other');
    expect(mapCategory(['en:unknown-thing'])).toBe('other');
  });
  it('converts cl to ml and rejects bad quantities', () => {
    expect(mapQuantity(33, 'cl')).toEqual({ quantity: 330, unit: 'ml' });
    expect(mapQuantity('1.5', 'l')).toEqual({ quantity: 1.5, unit: 'l' });
    expect(mapQuantity(0, 'g')).toBeNull();
    expect(mapQuantity(10, 'oz')).toBeNull();
    expect(mapQuantity(undefined, 'g')).toBeNull();
  });
});

describe('isValidBarcode', () => {
  it('checks length and GS1 check digit', () => {
    expect(isValidBarcode('3017620422003')).toBe(true);
    expect(isValidBarcode('5449000000996')).toBe(true);
    expect(isValidBarcode('96385074')).toBe(true);
    expect(isValidBarcode('3017620422004')).toBe(false);
    expect(isValidBarcode('123')).toBe(false);
    expect(isValidBarcode('30176204220ab')).toBe(false);
  });
});

describe('fetchOffProduct', () => {
  beforeEach(resetRateLimit);
  const ok = (body: unknown, status = 200) =>
    jest.fn().mockResolvedValue({
      ok: status < 400,
      status,
      json: async () => body,
    }) as unknown as typeof fetch;

  it('sends the User-Agent and returns the mapped product', async () => {
    const f = ok(NUTELLA);
    const r = await fetchOffProduct('3017620422003', f, () => 100_000);
    expect(r.kind).toBe('found');
    const [url, init] = (f as unknown as jest.Mock).mock.calls[0];
    expect(url).toContain('/3017620422003.json');
    expect(init.headers['User-Agent']).toBe(USER_AGENT);
  });
  it('does not call the network for invalid codes', async () => {
    const f = ok(NUTELLA);
    expect(await fetchOffProduct('123', f)).toEqual({ kind: 'error', reason: 'invalid' });
    expect(f).not.toHaveBeenCalled();
  });
  it('maps HTTP 429 and network failures to errors', async () => {
    expect(await fetchOffProduct('3017620422003', ok({}, 429), () => 100_000)).toEqual({
      kind: 'error',
      reason: 'rate_limit',
    });
    resetRateLimit();
    const boom = jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
    expect(await fetchOffProduct('3017620422003', boom, () => 100_000)).toEqual({
      kind: 'error',
      reason: 'network',
    });
  });
  it('spaces requests to stay under the rate limit', async () => {
    const f = ok(NUTELLA);
    await fetchOffProduct('3017620422003', f, () => 100_000);
    expect(await fetchOffProduct('5449000000996', f, () => 101_000)).toEqual({
      kind: 'error',
      reason: 'rate_limit',
    });
    expect(f).toHaveBeenCalledTimes(1);
  });
});
