import { databaseEnv } from '@dentcore/config';
import { connectDatabase } from '@dentcore/database';

const env = databaseEnv.parse(process.env);
const database = await connectDatabase(env.MONGODB_URI);
console.info('DentCore scheduler connected to MongoDB. No jobs registered yet.');

// Keep this process independent of the API, including its connection lifecycle.
process.once('SIGINT', () => void database.destroy());
process.once('SIGTERM', () => void database.destroy());
