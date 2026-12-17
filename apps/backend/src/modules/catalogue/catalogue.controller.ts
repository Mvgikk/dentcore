import {
  catalogueRequestSchema,
  type ApiResponse,
  type CatalogueResponseDto,
} from '@dentcore/contracts';
import type { Request, Response } from 'express';
import type { CatalogueServiceInstance } from './services/catalogue.service.ts';

export function createCatalogueController(catalogue: CatalogueServiceInstance) {
  return {
    async list(req: Request, res: Response<ApiResponse<CatalogueResponseDto>>) {
      const input = catalogueRequestSchema.parse(req.query);
      const data = await catalogue.getCatalogue(input);
      res.json({ data });
    },
  };
}
