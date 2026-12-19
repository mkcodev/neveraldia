import { z } from 'zod';

import { UNITS } from '@/db/enums';
import { normalizeName } from '@/lib/normalize';

export const ingredientSchema = z.object({
  name: z.string().trim().min(1),
  normalizedName: z
    .string()
    .min(1)
    .refine(
      (v) => v === normalizeName(v),
      'normalizedName must be lowercase, without accents or punctuation',
    ),
  quantity: z.number().positive(),
  unit: z.enum(UNITS),
  optional: z.boolean().default(false),
});

export const recipeSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'id must be kebab-case'),
  name: z.string().trim().min(1),
  minutes: z.number().int().positive(),
  servings: z.number().int().positive(),
  ingredients: z.array(ingredientSchema).min(1),
  steps: z.array(z.string().trim().min(1)).min(1),
  tags: z.array(z.string().trim().min(1)).default([]),
});

export const recipesSchema = z.array(recipeSchema).superRefine((recipes, ctx) => {
  const seen = new Set<string>();
  recipes.forEach((r, i) => {
    if (seen.has(r.id))
      ctx.addIssue({ code: 'custom', message: `duplicate recipe id "${r.id}"`, path: [i, 'id'] });
    seen.add(r.id);
  });
});

export type Ingredient = z.infer<typeof ingredientSchema>;
export type Recipe = z.infer<typeof recipeSchema>;
