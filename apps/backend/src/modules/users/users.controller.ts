import {
  updateLanguageRequestSchema,
  type ApiResponse,
  type UserProfileResponseDto,
} from '@dentcore/contracts';
import type { Request, Response } from 'express';
import type { UsersServiceInstance } from './services/users.service.ts';

export function createUsersController(users: UsersServiceInstance) {
  return {
    async profile(_req: Request, res: Response<ApiResponse<UserProfileResponseDto>>) {
      const profile = await users.profile(res.locals.identity.sub);
      res.json({ data: profile });
    },

    async setLanguage(req: Request, res: Response) {
      const input = updateLanguageRequestSchema.parse(req.body);
      await users.setLanguage(res.locals.identity.sub, input);
      res.sendStatus(204);
    },
  };
}
