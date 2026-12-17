import { z } from 'zod';

export const languageSchema = z.enum(['pl', 'en']);
export type Language = z.infer<typeof languageSchema>;
