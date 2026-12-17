import { Router } from 'express';
import { createCatalogueController } from './catalogue.controller.ts';
import type { CatalogueServiceInstance } from './services/catalogue.service.ts';

export function catalogueRouter(catalogue: CatalogueServiceInstance) {
  const router = Router();
  const controller = createCatalogueController(catalogue);
  router.get('/catalogue', controller.list);
  return router;
}
