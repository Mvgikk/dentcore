import { z } from 'zod';
import { languageSchema } from '../../common/language.schema.ts';

export const catalogueRequestSchema = z.strictObject({
  language: languageSchema.default('pl'),
});

export type CatalogueRequestDto = z.infer<typeof catalogueRequestSchema>;
