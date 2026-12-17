export type { ApiResponse } from './common/dto/api-response.dto.ts';
export type { ProblemDetailsDto } from './common/dto/problem-details.dto.ts';
export type { HealthResponseDto } from './health/dto/health-response.dto.ts';

export {
  catalogueRequestSchema,
  type CatalogueRequestDto,
} from './catalogue/dto/catalogue-request.dto.ts';
export type { CatalogueResponseDto } from './catalogue/dto/catalogue-response.dto.ts';
export type { DentistResponseDto } from './catalogue/dto/dentist-response.dto.ts';
export type { TreatmentResponseDto } from './catalogue/dto/treatment-response.dto.ts';

export type { Language } from './common/language.schema.ts';
export { userRoleSchema, type UserRole } from './auth/auth.schemas.ts';
export type { AccessTokenResponseDto } from './auth/dto/access-token-response.dto.ts';
export { loginRequestSchema, type LoginRequestDto } from './auth/dto/login-request.dto.ts';
export { registerRequestSchema, type RegisterRequestDto } from './auth/dto/register-request.dto.ts';
export type { RegisterResponseDto } from './auth/dto/register-response.dto.ts';
export {
  updateLanguageRequestSchema,
  type UpdateLanguageRequestDto,
} from './auth/dto/update-language-request.dto.ts';
export type { UserProfileResponseDto } from './auth/dto/user-profile-response.dto.ts';
export {
  verifyEmailRequestSchema,
  type VerifyEmailRequestDto,
} from './auth/dto/verify-email-request.dto.ts';
