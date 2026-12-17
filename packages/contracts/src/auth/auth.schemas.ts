import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const languageSchema = z.enum(['pl', 'en']);
export type Language = z.infer<typeof languageSchema>;

export const userRoleSchema = z.enum(['patient', 'administrator']);
export type UserRole = z.infer<typeof userRoleSchema>;
