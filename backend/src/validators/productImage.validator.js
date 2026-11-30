import { z } from 'zod';

export const imageOrderSchema = z.object({
  order: z.array(z.number().int().positive()).min(1).max(10),
});
