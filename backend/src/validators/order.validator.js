import { z } from 'zod';

export const statusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'packed', 'shipped', 'completed', 'cancelled']),
});

// action: 'received' = the money arrived (cash collected or transfer verified), 'refunded' = it was given back
export const paymentSchema = z.object({
  action: z.enum(['received', 'refunded']),
  reference: z.string().trim().max(100).optional(),
});
