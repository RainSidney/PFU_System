import { z } from 'zod';

export const REASONS = ['damaged', 'wrong_item', 'wrong_size', 'not_as_described', 'other'];

// Customer: ask for a return
export const createReturnSchema = z
  .object({
    reason: z.enum(REASONS),
    details: z.string().trim().max(1000).optional(),
    items: z
      .array(
        z.object({
          orderItemId: z.number().int().positive(),
          quantity: z.number().int().min(1).max(50),
        })
      )
      .min(1, 'Choose at least one item')
      .max(50),
  })
  .refine((d) => d.reason !== 'other' || (d.details && d.details.length >= 5), {
    message: 'Please describe the problem',
    path: ['details'],
  });

// Staff: move a return forward
export const returnActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('approve'), note: z.string().trim().max(500).optional() }),
  z.object({
    action: z.literal('reject'),
    note: z.string().trim().min(3, 'Give the customer a reason').max(500),
  }),
  z.object({
    action: z.literal('receive'),
    dispositions: z
      .array(
        z.object({
          returnItemId: z.number().int().positive(),
          disposition: z.enum(['restock', 'discard']),
        })
      )
      .min(1),
    note: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal('complete'),
    resolution: z.enum(['refund', 'replacement']),
    amount: z.number().min(0).max(10000000).optional(),
    note: z.string().trim().max(500).optional(),
  }),
]);
