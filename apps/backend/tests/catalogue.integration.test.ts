import { connectDatabase, initAppModels, type AppModels } from '@dentcore/database';
import { MongoDBContainer, type StartedMongoDBContainer } from '@testcontainers/mongodb';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { seedCatalogue } from '../scripts/catalogue-data.ts';

let container: StartedMongoDBContainer;
let db: Awaited<ReturnType<typeof connectDatabase>>;
let models: AppModels;

beforeAll(async () => {
  container = await new MongoDBContainer('mongo:8.0.40').start();
  db = await connectDatabase(
    `${container.getConnectionString()}/catalogue_test?replicaSet=rs0&directConnection=true`,
  );
  models = await initAppModels(db);
  await seedCatalogue(models);
}, 180_000);

afterAll(async () => {
  await db?.destroy();
  await container?.stop();
}, 30_000);

it('preserves split shifts and rejects overlapping intervals and invalid durations', async () => {
  const dentist = await models.Dentist.findOne({ firstName: 'Lena' }).orFail();
  expect(dentist.weeklyShifts.filter((shift) => shift.weekday === 1)).toMatchObject([
    { startMinute: 480, endMinute: 720 },
    { startMinute: 780, endMinute: 1020 },
  ]);
  dentist.weeklyShifts.push({ weekday: 1, startMinute: 700, endMinute: 750 });
  await expect(dentist.validate()).rejects.toMatchObject({ name: 'ValidationError' });
  const treatment = await models.Treatment.findOne().orFail();
  treatment.durationMinutes = 20;
  await expect(treatment.validate()).rejects.toMatchObject({ name: 'ValidationError' });
});
