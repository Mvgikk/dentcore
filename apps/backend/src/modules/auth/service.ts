import type { AuthModels, UserProfile } from '@dentcore/database';
import { ApiError } from '../../errors.ts';
import type { SendVerification } from '../notifications/verification.ts';
import { hashPassword, matchesPassword } from './passwords.ts';
import type { Login, Registration } from './schemas.ts';
import { accessTokens, digest, newToken, unauthorized, type Identity } from './tokens.ts';

const day = 24 * 60 * 60 * 1000;

function verificationFields(token: string) {
  return { verificationHash: digest(token), verificationExpiresAt: new Date(Date.now() + day) };
}

async function createUser(
  { User }: AuthModels,
  { password, ...profile }: Registration,
  role: UserProfile['role'],
  token?: string,
) {
  const passwordHash = await hashPassword(password);
  try {
    await User.create({
      ...profile,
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

export function initializeAdmin(models: AuthModels, input: Registration) {
  return createUser(models, input, 'administrator');
}

export interface AuthOptions {
  models: AuthModels;
  key: Uint8Array;
  sendVerification: SendVerification;
  origin: string;
}

export function createAuthService({ models, key, sendVerification }: AuthOptions) {
  const { User, Session } = models;
  const tokens = accessTokens(key);

  async function deliver(recipient: Pick<UserProfile, 'email' | 'language'>, token: string) {
    try {
      await sendVerification(recipient, token);
    } catch {
      throw new ApiError(503, 'MAIL_UNAVAILABLE', 'Sign in and request a new verification email.');
    }
  }

  async function activeUser(id: string) {
    const user = await User.findOne({ _id: id, status: 'active' });
    if (!user) throw unauthorized();
    return user;
  }

  return {
    async register(input: Registration) {
      const token = newToken();
      await createUser(models, input, 'patient', token);
      await deliver({ email: input.email, language: input.language }, token);
    },

    async verifyEmail(token: string) {
      const result = await User.updateOne(
        {
          verificationHash: digest(token),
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
      const token = newToken();
      const user = await User.findOneAndUpdate(
        { _id: userId, status: 'active', emailVerified: false },
        { $set: verificationFields(token) },
      );
      if (user) await deliver({ email: user.email, language: user.language }, token);
    },

    async login({ email, password, rememberMe }: Login, device: string) {
      const user = await User.findOne({ email }).select('+passwordHash');
      const valid = await matchesPassword(password, user?.passwordHash);
      if (!valid || !user || user.status !== 'active') {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
      }
      const refreshToken = newToken();
      const now = new Date();
      const expiresAt = new Date(now.getTime() + (rememberMe ? 30 : 1) * day);
      const session = await Session.create({
        userId: user._id,
        refreshHash: digest(refreshToken),
        createdAt: now,
        lastRefreshedAt: now,
        expiresAt,
        rememberMe,
        device: device.slice(0, 256) || 'Unknown',
      });
      const accessToken = await tokens.sign({ sub: user.id, sid: session.id, role: user.role });
      return { accessToken, refreshToken, expiresAt };
    },

    async refresh(previous: string) {
      const refreshToken = newToken();
      const now = new Date();
      // Only one caller can replace this hash. Rotation never extends the original expiry.
      const session = await Session.findOneAndUpdate(
        { refreshHash: digest(previous), revokedAt: null, expiresAt: { $gt: now } },
        { $set: { refreshHash: digest(refreshToken), lastRefreshedAt: now } },
      );
      if (!session) throw unauthorized();
      const user = await activeUser(session.userId.toString());
      const accessToken = await tokens.sign({ sub: user.id, sid: session.id, role: user.role });
      return { accessToken, refreshToken, expiresAt: session.expiresAt };
    },

    async logout(token: string) {
      await Session.updateOne(
        { refreshHash: digest(token), revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    },

    verifyAccess: tokens.verify,

    async requireLiveSession({ sub, sid }: Identity) {
      const active = await Session.exists({
        _id: sid,
        userId: sub,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      });
      if (!active) throw unauthorized();
    },

    async profile(id: string): Promise<UserProfile> {
      const { firstName, lastName, email, language, emailVerified, role } = await activeUser(id);
      return { firstName, lastName, email, language, emailVerified, role };
    },

    async setLanguage(id: string, language: UserProfile['language']) {
      const result = await User.updateOne({ _id: id, status: 'active' }, { $set: { language } });
      if (!result.matchedCount) throw unauthorized();
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
