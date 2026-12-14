import express from 'express';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/v1/health', (_request, response) => {
    response.json({ data: { status: 'ok' } });
  });

  app.use((_request, response) => {
    response.status(404).type('application/problem+json').json({
      type: '/problems/route-not-found',
      title: 'Route not found',
      status: 404,
      detail: 'No route matches this request.',
      code: 'ROUTE_NOT_FOUND',
    });
  });

  return app;
}
