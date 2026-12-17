import { randomBytes } from 'node:crypto';
import type { CatalogueResponseDto } from '@dentcore/contracts';
import { connectDatabase, initAppModels, type AppModels } from '@dentcore/database';
import { MongoDBContainer, type StartedMongoDBContainer } from '@testcontainers/mongodb';
import request from 'supertest';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { seedCatalogue } from '../scripts/catalogue-data.ts';
import { createApp } from '../src/app.ts';

let container: StartedMongoDBContainer;
let db: Awaited<ReturnType<typeof connectDatabase>>;
let models: AppModels;
let app: ReturnType<typeof createApp>;
const endpoint = '/api/v1/catalogue';

beforeAll(async () => {
  container = await new MongoDBContainer('mongo:8.0.40').start();
  db = await connectDatabase(
    `${container.getConnectionString()}/catalogue_test?replicaSet=rs0&directConnection=true`,
  );
  models = await initAppModels(db);
  app = createApp({
    models,
    origin: 'http://localhost:5173',
    key: randomBytes(32),
    emailService: {
      async send() {
        throw new Error('Unexpected email');
      },
    },
  });
  await seedCatalogue(models);
}, 180_000);

afterAll(async () => {
  await db?.destroy();
  await container?.stop();
}, 30_000);

async function catalogue(language?: string): Promise<CatalogueResponseDto> {
  const response = await request(app).get(endpoint).query({ language }).expect(200);
  return response.body.data;
}

it('serves a public Polish catalogue with per-field English fallback', async () => {
  const polish = await catalogue();
  const english = await catalogue('en');
  const fluoride = polish.treatments.find((item) => item.name === 'Fluoryzacja')!;
  expect(english.treatments.find((item) => item.id === fluoride.id)).toMatchObject({
    name: 'Fluoride treatment',
    description: fluoride.description,
    priceGrosz: 9000,
    durationMinutes: 15,
  });
  const dentist = english.dentists.find((item) => item.firstName === 'Lena')!;
  expect(dentist.specializations).toContain('Preventive care');
  expect(dentist.treatmentIds).toContain(fluoride.id);
  expect(dentist).not.toHaveProperty('weeklyShifts');
  expect(dentist).not.toHaveProperty('active');
  await request(app).get(endpoint).query({ language: 'de' }).expect(422);
  await request(app).get(endpoint).query({ active: 'false' }).expect(422);
});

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

it('seeds repeatably without restoring deactivated entries or exposing incompatible choices', async () => {
  const surgeon = await models.Dentist.findOne({ firstName: 'Marek' }).orFail();
  const checkUp = await models.Treatment.findOne({ 'name.en': 'Dental check-up' }).orFail();
  try {
    await surgeon.updateOne({ active: false });
    await checkUp.updateOne({ active: false });
    await seedCatalogue(models);
    expect(await models.Dentist.countDocuments()).toBe(3);
    expect(await models.Treatment.countDocuments()).toBe(6);
    expect(await models.Specialization.countDocuments()).toBe(4);
    const result = await catalogue('en');
    expect(result.dentists.map((item) => item.id)).not.toContain(surgeon.id);
    expect(result.treatments.map((item) => item.name)).not.toContain('Tooth extraction');
    expect(result.treatments.map((item) => item.id)).not.toContain(checkUp.id);
    for (const dentist of result.dentists) {
      expect(dentist.treatmentIds).not.toContain(checkUp.id);
      expect(dentist.treatmentIds.length).toBeGreaterThan(0);
    }
  } finally {
    await surgeon.updateOne({ active: true });
    await checkUp.updateOne({ active: true });
  }
});
