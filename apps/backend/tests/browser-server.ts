import { connectDatabase, initCatalogueModels } from '@dentcore/database';
import { MongoDBContainer } from '@testcontainers/mongodb';
import { seedCatalogue } from '../scripts/catalogue-data.ts';

// Playwright owns this process. Set the disposable URI before loading the real API.
const container = await new MongoDBContainer('mongo:8.0.40').start();
process.env.MONGODB_URI = `${container.getConnectionString()}/browser_test?replicaSet=rs0&directConnection=true`;
const database = await connectDatabase(process.env.MONGODB_URI);
try {
  await seedCatalogue(await initCatalogueModels(database));
} finally {
  await database.destroy();
}
await import('../src/server.ts');
