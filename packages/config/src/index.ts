import { z } from 'zod';

export const port = z.coerce.number().int().min(1).max(65535);

export const databaseEnv = z.object({
  MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\/\S+$/, 'Expected a MongoDB connection URI'),
});
