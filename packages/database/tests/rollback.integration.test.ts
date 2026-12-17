import { MongoDBContainer } from '@testcontainers/mongodb';
import { expect, it } from 'vitest';
import { connectDatabase } from '../src/index.ts';

it('rolls back a write when a transaction fails', async () => {
  // The MongoDB module initializes rs0 and waits for a writable primary.
  const container = await new MongoDBContainer('mongo:8.0.40').start();
  try {
    const uri = `${container.getConnectionString()}/dentcore_test?replicaSet=rs0&directConnection=true`;
    const connection = await connectDatabase(uri);
    try {
      const records = await connection.createCollection('rollback_test');
      const failure = new Error('Abort after writing');

      await expect(
        connection.transaction(async (session) => {
          await records.insertOne({ value: 'temporary' }, { session });
          expect(await records.countDocuments({}, { session })).toBe(1);
          throw failure;
        }),
      ).rejects.toBe(failure);

      expect(await records.countDocuments()).toBe(0);
    } finally {
      await connection.destroy();
    }
  } finally {
    await container.stop();
  }
}, 180_000);
