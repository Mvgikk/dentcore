import { z } from 'zod';
import { languageSchema } from '../../common/language.schema.ts';
import { emailSchema } from '../auth.schemas.ts';

const nameSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[^\p{Cc}]+$/u);

export const registerRequestSchema = z.strictObject({
  firstName: nameSchema,
  lastName: nameSchema,
  email: emailSchema,
  password: z.string().min(12).max(128),
  language: languageSchema.default('pl'),
});

export type RegisterRequestDto = z.infer<typeof registerRequestSchema>;
