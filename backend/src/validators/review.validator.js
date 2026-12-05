import { z } from 'zod';

// Arrives as multipart form data, so numbers come in as text: coerce turns "5" into 5
export const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1, 'Choose a star rating').max(5, 'Choose a star rating'),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().max(2000).optional(),
});

export const moderationSchema = z.object({
  status: z.enum(['published', 'hidden']),
  note: z.string().trim().max(255).optional(),
});
