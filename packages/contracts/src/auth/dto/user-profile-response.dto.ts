import type { Language, UserRole } from '../auth.schemas.ts';

export interface UserProfileResponseDto {
  firstName: string;
  lastName: string;
  email: string;
  language: Language;
  emailVerified: boolean;
  role: UserRole;
}
