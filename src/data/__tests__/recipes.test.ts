import recipesData from '../recipes.json';
import seed from '../products-seed.json';
import { recipesSchema } from '@/lib/recipes/schema';
import { nameVariants } from '@/lib/parser';

/**
 * `npm run validate:recipes` runs this file. Schema problems fail; ingredients that do not match
 * any catalogue product only warn (the user may stock their own products).
 */
describe('src/data/recipes.json', () => {
  it('matches the recipe schema', () => {
    const result = recipesSchema.safeParse(recipesData);
    if (!result.success) {
      throw new Error(
        result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n'),
      );
    }
  });

  it('warns about ingredients unknown to the catalogue', () => {
    const known = new Set(seed.flatMap((p) => nameVariants(p.normalizedName)));
    const unknown = new Set<string>();
    for (const r of recipesSchema.parse(recipesData)) {
      for (const i of r.ingredients) {
        if (!nameVariants(i.normalizedName).some((v) => known.has(v)))
          unknown.add(`${r.id}: ${i.normalizedName}`);
      }
    }
    if (unknown.size)
      console.warn(`Ingredients not in the product catalogue:\n${[...unknown].join('\n')}`);
    expect(true).toBe(true);
  });
});
