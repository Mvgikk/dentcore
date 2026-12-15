import { databaseEnv, port } from '@dentcore/config';
import { connectDatabase } from '@dentcore/database';
import { createApp } from './app.ts';

const env = databaseEnv.extend({ PORT: port.default(3000) }).parse(process.env);
const database = await connectDatabase(env.MONGODB_URI);

const server = createApp().listen(env.PORT, (error) => {
  if (error) {
    console.error('Cannot start the DentCore API:', error.message);
    process.exitCode = 1;
    void database.destroy();
    return;
  }
  console.info(`DentCore API listening at http://localhost:${env.PORT}/api/v1`);
});

function shutdown() {
  server.close(() => void database.destroy());
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
