import request from 'supertest';
import { expect, it } from 'vitest';
import { createApp } from '../src/app.ts';

const app = createApp();

it('serves the versioned health endpoint without infrastructure or authentication', async () => {
  const response = await request(app).get('/api/v1/health').expect(200);
  expect(response.body.data.status).toBe('ok');
});

it('returns Problem Details instead of an HTML page for an unknown API version', async () => {
  const response = await request(app)
    .get('/api/v999/health')
    .expect(404)
    .expect('Content-Type', /application\/problem\+json/);

  expect(response.body).toMatchObject({ status: 404, code: 'ROUTE_NOT_FOUND' });
});
