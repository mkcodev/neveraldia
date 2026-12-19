import { z } from 'zod';

import { CATEGORIES, UNITS, ZONES } from '@/db/enums';

export const seedProductSchema = z.object({
  name: z.string().min(1),
  normalizedName: z.string().min(1),
  category: z.enum(CATEGORIES),
  defaultZone: z.enum(ZONES),
  defaultUnit: z.enum(UNITS),
  shelfLifeDays: z.number().int().positive(),
  freezable: z.boolean(),
});

export const seedSchema = z.array(seedProductSchema);
export type SeedProduct = z.infer<typeof seedProductSchema>;
