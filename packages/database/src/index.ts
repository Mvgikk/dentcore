import mongoose from 'mongoose';
export { initAuthModels, type AuthModels, type UserProfile } from './auth.ts';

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
