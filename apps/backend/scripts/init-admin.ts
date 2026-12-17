import { databaseEnv } from '@dentcore/config';
import { registerRequestSchema } from '@dentcore/contracts';
import { connectDatabase, initAuthModels } from '@dentcore/database';
import { ApiError } from '../src/common/errors/api.error.ts';
import AuthService from '../src/modules/auth/services/auth.service.ts';
import UsersService from '../src/modules/users/services/users.service.ts';

const input = registerRequestSchema.safeParse({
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
    const models = await initAuthModels(db);
    const users = UsersService.create(models.User);
    await AuthService.initializeAdmin(users, input.data);
    console.info('Administrator created.');
  } catch (error) {
    console.error(error instanceof ApiError ? error.message : 'Administrator creation failed.');
    process.exitCode = 1;
  } finally {
    await db.destroy();
  }
}
