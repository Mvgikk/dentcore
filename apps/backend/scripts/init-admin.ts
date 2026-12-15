import { databaseEnv } from '@dentcore/config';
import { connectDatabase, initAuthModels } from '@dentcore/database';
import { registration } from '../src/modules/auth/schemas.ts';
import { initializeAdmin } from '../src/modules/auth/service.ts';
import { ApiError } from '../src/errors.ts';

const input = registration.safeParse({
  firstName: process.env.ADMIN_FIRST_NAME,
  lastName: process.env.ADMIN_LAST_NAME,
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
  language: process.env.ADMIN_LANGUAGE,
});
if (!input.success) {
  const fields = input.error.issues.map((issue) => issue.path.join('.'));
  console.error('Missing or invalid administrator settings:', fields.join(', '));
  process.exitCode = 1;
} else {
  const db = await connectDatabase(databaseEnv.parse(process.env).MONGODB_URI);
  try {
    await initializeAdmin(await initAuthModels(db), input.data);
    console.info('Administrator created.');
  } catch (error) {
    console.error(error instanceof ApiError ? error.message : 'Administrator creation failed.');
    process.exitCode = 1;
  } finally {
    await db.destroy();
  }
}
