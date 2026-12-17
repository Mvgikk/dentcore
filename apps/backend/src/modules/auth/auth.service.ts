import type {
  LoginRequestDto,
  RegisterRequestDto,
  UpdateLanguageRequestDto,
  UserProfileResponseDto,
  UserRole,
  VerifyEmailRequestDto,
} from '@dentcore/contracts';
import type { AuthModels } from '@dentcore/database';
import { ApiError } from '../../common/errors/api.error.ts';
import { UnauthorizedError } from '../../common/errors/unauthorized.error.ts';
import type { SendVerification, VerificationRecipient } from '../notifications/verification.ts';
import PasswordService from './services/passwords.service.ts';
import TokenService, { type Identity } from './services/tokens.service.ts';

const day = 24 * 60 * 60 * 1000;

function verificationFields(token: string) {
  return {
    verificationHash: TokenService.digest(token),
    verificationExpiresAt: new Date(Date.now() + day),
  };
}

async function createUser(
  models: AuthModels,
  input: RegisterRequestDto,
  role: UserRole,
  token?: string,
) {
  const passwordHash = await PasswordService.hash(input.password);
  try {
    await models.User.create({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      language: input.language,
      role,
      passwordHash,
      emailVerified: role === 'administrator',
      ...(token && verificationFields(token)),
    });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 11000) {
      throw new ApiError(409, 'EMAIL_IN_USE', 'That email address is already registered.');
    }
    throw error;
  }
}

export function initializeAdmin(models: AuthModels, input: RegisterRequestDto) {
  return createUser(models, input, 'administrator');
}

export interface AuthOptions {
  models: AuthModels;
  key: Uint8Array;
  sendVerification: SendVerification;
  origin: string;
}

// Internal result: only the access token belongs in the JSON response.
export interface SessionCredentials {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

export function createAuthService({ models, key, sendVerification }: AuthOptions) {
  const { User, Session } = models;

  async function deliver(recipient: VerificationRecipient, token: string) {
    try {
      await sendVerification(recipient, token);
    } catch {
      throw new ApiError(503, 'MAIL_UNAVAILABLE', 'Sign in and request a new verification email.');
    }
  }

  async function activeUser(id: string) {
    const user = await User.findOne({ _id: id, status: 'active' });
    if (!user) throw new UnauthorizedError();
    return user;
  }

  return {
    async register(input: RegisterRequestDto) {
      const token = TokenService.generateOpaqueToken();
      await createUser(models, input, 'patient', token);
      await deliver({ email: input.email, language: input.language }, token);
    },

    async verifyEmail(input: VerifyEmailRequestDto) {
      const result = await User.updateOne(
        {
          verificationHash: TokenService.digest(input.token),
          verificationExpiresAt: { $gt: new Date() },
          emailVerified: false,
          status: 'active',
        },
        {
          $set: { emailVerified: true },
          $unset: { verificationHash: 1, verificationExpiresAt: 1 },
        },
      );
      if (!result.matchedCount) {
        throw new ApiError(422, 'INVALID_LINK', 'The verification link is invalid or expired.');
      }
    },

    async resend(userId: string) {
      const token = TokenService.generateOpaqueToken();
      const user = await User.findOneAndUpdate(
        { _id: userId, status: 'active', emailVerified: false },
        { $set: verificationFields(token) },
      );
      if (user) await deliver({ email: user.email, language: user.language }, token);
    },

    async login(input: LoginRequestDto, device: string): Promise<SessionCredentials> {
      const user = await User.findOne({ email: input.email }).select('+passwordHash');
      const valid = await PasswordService.matches(input.password, user?.passwordHash);
      if (!valid || !user || user.status !== 'active') {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
      }
      const refreshToken = TokenService.generateOpaqueToken();
      const now = new Date();
      const expiresAt = new Date(now.getTime() + (input.rememberMe ? 30 : 1) * day);
      const session = await Session.create({
        userId: user._id,
        refreshHash: TokenService.digest(refreshToken),
        createdAt: now,
        lastRefreshedAt: now,
        expiresAt,
        rememberMe: input.rememberMe,
        device: device.slice(0, 256) || 'Unknown',
      });
      const identity = { sub: user.id, sid: session.id, role: user.role };
      const accessToken = await TokenService.signAccessToken(identity, key);
      return { accessToken, refreshToken, expiresAt };
    },

    async refresh(previous: string): Promise<SessionCredentials> {
      const refreshToken = TokenService.generateOpaqueToken();
      const now = new Date();
      // Only one caller can replace this hash. Rotation never extends the original expiry.
      const session = await Session.findOneAndUpdate(
        { refreshHash: TokenService.digest(previous), revokedAt: null, expiresAt: { $gt: now } },
        { $set: { refreshHash: TokenService.digest(refreshToken), lastRefreshedAt: now } },
      );
      if (!session) throw new UnauthorizedError();
      const user = await activeUser(session.userId.toString());
      const identity = { sub: user.id, sid: session.id, role: user.role };
      const accessToken = await TokenService.signAccessToken(identity, key);
      return { accessToken, refreshToken, expiresAt: session.expiresAt };
    },

    async logout(token: string) {
      await Session.updateOne(
        { refreshHash: TokenService.digest(token), revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    },

    verifyAccess(token: string) {
      return TokenService.verifyAccessToken(token, key);
    },

    async requireLiveSession({ sub, sid }: Identity) {
      const active = await Session.exists({
        _id: sid,
        userId: sub,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      });
      if (!active) throw new UnauthorizedError();
    },

    async profile(id: string): Promise<UserProfileResponseDto> {
      const user = await activeUser(id);

      return {
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        language: user.language,
        emailVerified: user.emailVerified,
        role: user.role,
      };
    },

    async setLanguage(id: string, input: UpdateLanguageRequestDto) {
      const result = await User.updateOne(
        { _id: id, status: 'active' },
        { $set: { language: input.language } },
      );
      if (!result.matchedCount) throw new UnauthorizedError();
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
