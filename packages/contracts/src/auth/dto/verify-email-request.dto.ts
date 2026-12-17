import { z } from 'zod';

export const verifyEmailRequestSchema = z.strictObject({
  token: z.string().regex(/^[\w-]{43}$/),
});

export type VerifyEmailRequestDto = z.infer<typeof verifyEmailRequestSchema>;
