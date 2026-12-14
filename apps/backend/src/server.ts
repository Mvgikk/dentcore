import { z } from 'zod';
import { createApp } from './app.ts';

const port = z.coerce.number().int().min(1).max(65535).default(3000).parse(process.env.PORT);

createApp().listen(port, (error) => {
  if (error) throw error;
  console.info(`DentCore API listening at http://localhost:${port}/api/v1`);
});
