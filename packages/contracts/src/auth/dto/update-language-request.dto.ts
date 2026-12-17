import { z } from 'zod';
import { languageSchema } from '../../common/language.schema.ts';

export const updateLanguageRequestSchema = z.strictObject({
  language: languageSchema,
});

export type UpdateLanguageRequestDto = z.infer<typeof updateLanguageRequestSchema>;
