import mongoose from 'mongoose';
import { initAuthModels } from './auth.ts';
import { initCatalogueModels } from './catalogue.ts';
export { initAuthModels, type AuthModels } from './auth.ts';
export { initCatalogueModels, type CatalogueModels } from './catalogue.ts';

export async function initAppModels(connection: mongoose.Connection) {
  const [auth, catalogue] = await Promise.all([
    initAuthModels(connection),
    initCatalogueModels(connection),
  ]);
  return { ...auth, ...catalogue };
}

export type AppModels = Awaited<ReturnType<typeof initAppModels>>;

export async function connectDatabase(uri: string) {
  const connection = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 10_000 });

  try {
    await connection.asPromise();
    const hello = await connection.getClient().db().admin().command({ hello: 1 });
    if (!hello.setName || !hello.isWritablePrimary) {
      throw new Error('DentCore requires a writable MongoDB replica set primary.');
    }
    return connection;
  } catch (error) {
    await connection.destroy();
    throw error;
  }
}
