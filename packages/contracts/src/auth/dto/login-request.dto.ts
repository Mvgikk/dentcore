import { z } from 'zod';
import { emailSchema } from '../auth.schemas.ts';

export const loginRequestSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(128),
  rememberMe: z.boolean().default(false),
});

export type LoginRequestDto = z.infer<typeof loginRequestSchema>;
