import { z } from 'zod';

const name = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[^\p{Cc}]+$/u);
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const language = z.enum(['pl', 'en']);
export const registration = z.strictObject({
  firstName: name,
  lastName: name,
  email,
  password: z.string().min(12).max(128),
  language: language.default('pl'),
});
export type Registration = z.infer<typeof registration>;

export const login = z.strictObject({
  email,
  password: z.string().min(1).max(128),
  rememberMe: z.boolean().default(false),
});
export type Login = z.infer<typeof login>;

export const verification = z.strictObject({ token: z.string().regex(/^[\w-]{43}$/) });
export const preferences = z.strictObject({ language });
