import { databaseEnv } from '@dentcore/config';
import { connectDatabase, initCatalogueModels } from '@dentcore/database';
import { seedCatalogue } from './catalogue-data.ts';

const database = await connectDatabase(databaseEnv.parse(process.env).MONGODB_URI);
try {
  await seedCatalogue(await initCatalogueModels(database));
  console.info('Fictional clinic catalogue ready.');
} finally {
  await database.destroy();
}
