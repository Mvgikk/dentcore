import type {
  LoginRequestDto,
  RegisterRequestDto,
  UpdateLanguageRequestDto,
  UserProfileResponseDto,
  UserRole,
  VerifyEmailRequestDto,
} from '@dentcore/contracts';
import type { AuthModels } from '@dentcore/database';
import { DatabaseConstants } from '../../../common/constants/database.constants.ts';
import { TimeConstants } from '../../../common/constants/time.constants.ts';
import { ApiError } from '../../../common/errors/api.error.ts';
import { UnauthorizedError } from '../../../common/errors/unauthorized.error.ts';
import type { SendVerification, VerificationRecipient } from '../../notifications/verification.ts';
import { AccountConstants } from '../../users/users.constants.ts';
import { SessionConstants, TokenConstants } from '../auth.constants.ts';
import PasswordService from './passwords.service.ts';
import TokenService, { type Identity } from './tokens.service.ts';

interface AuthOptions {
  models: AuthModels;
  key: Uint8Array;
  sendVerification: SendVerification;
  origin: string;
}

// Internal result: only the access token belongs in the JSON response.
interface SessionCredentials {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

function verificationFields(token: string) {
  const lifetimeMs = TokenConstants.VERIFICATION_TTL_HOURS * TimeConstants.HOUR_MS;
  return {
    verificationHash: TokenService.digest(token),
    verificationExpiresAt: new Date(Date.now() + lifetimeMs),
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
      emailVerified: role === AccountConstants.ADMIN_ROLE,
      ...(token && verificationFields(token)),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      'code' in error &&
      error.code === DatabaseConstants.DUPLICATE_KEY_CODE
    ) {
      throw new ApiError(409, 'EMAIL_IN_USE', 'That email address is already registered.');
    }
    throw error;
  }
}

function initializeAdmin(models: AuthModels, input: RegisterRequestDto) {
  return createUser(models, input, AccountConstants.ADMIN_ROLE);
}

async function deliver(
  sendVerification: SendVerification,
  recipient: VerificationRecipient,
  token: string,
) {
  try {
    await sendVerification(recipient, token, TokenConstants.VERIFICATION_TTL_HOURS);
  } catch {
    throw new ApiError(503, 'MAIL_UNAVAILABLE', 'Sign in and request a new verification email.');
  }
}

async function activeUser(models: AuthModels, id: string) {
  const user = await models.User.findOne({ _id: id, status: AccountConstants.ACTIVE_STATUS });
  if (!user) throw new UnauthorizedError();
  return user;
}

function create({ models, key, sendVerification }: AuthOptions) {
  const { User, Session } = models;

  async function register(input: RegisterRequestDto) {
    const token = TokenService.generateOpaqueToken();
    await createUser(models, input, AccountConstants.PATIENT_ROLE, token);
    const recipient = { email: input.email, language: input.language };
    await deliver(sendVerification, recipient, token);
  }

  async function verifyEmail(input: VerifyEmailRequestDto) {
    const result = await User.updateOne(
      {
        verificationHash: TokenService.digest(input.token),
        verificationExpiresAt: { $gt: new Date() },
        emailVerified: false,
        status: AccountConstants.ACTIVE_STATUS,
      },
      {
        $set: { emailVerified: true },
        $unset: { verificationHash: 1, verificationExpiresAt: 1 },
      },
    );
    if (!result.matchedCount) {
      throw new ApiError(422, 'INVALID_LINK', 'The verification link is invalid or expired.');
    }
  }

  async function resend(userId: string) {
    const token = TokenService.generateOpaqueToken();
    const user = await User.findOneAndUpdate(
      { _id: userId, status: AccountConstants.ACTIVE_STATUS, emailVerified: false },
      { $set: verificationFields(token) },
    );
    if (!user) return;
    const recipient = { email: user.email, language: user.language };
    await deliver(sendVerification, recipient, token);
  }

  async function login(input: LoginRequestDto, device: string): Promise<SessionCredentials> {
    const user = await User.findOne({ email: input.email }).select('+passwordHash');
    const passwordMatches = await PasswordService.matches(input.password, user?.passwordHash);
    if (!passwordMatches || !user || user.status !== AccountConstants.ACTIVE_STATUS) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
    }
    const refreshToken = TokenService.generateOpaqueToken();
    const now = new Date();
    const lifetimeMs = input.rememberMe
      ? SessionConstants.REMEMBER_ME_TTL_MS
      : SessionConstants.STANDARD_TTL_MS;
    const expiresAt = new Date(now.getTime() + lifetimeMs);
    const session = await Session.create({
      userId: user._id,
      refreshHash: TokenService.digest(refreshToken),
      createdAt: now,
      lastRefreshedAt: now,
      expiresAt,
      rememberMe: input.rememberMe,
      device: device.slice(0, SessionConstants.MAX_DEVICE_LENGTH) || 'Unknown',
    });
    const identity = { sub: user.id, sid: session.id, role: user.role };
    const accessToken = await TokenService.signAccessToken(identity, key);
    return { accessToken, refreshToken, expiresAt };
  }

  async function refresh(previous: string): Promise<SessionCredentials> {
    const refreshToken = TokenService.generateOpaqueToken();
    const now = new Date();
    // Only one caller can replace this hash. Rotation never extends the original expiry.
    const session = await Session.findOneAndUpdate(
      { refreshHash: TokenService.digest(previous), revokedAt: null, expiresAt: { $gt: now } },
      { $set: { refreshHash: TokenService.digest(refreshToken), lastRefreshedAt: now } },
    );
    if (!session) throw new UnauthorizedError();
    const user = await activeUser(models, session.userId.toString());
    const identity = { sub: user.id, sid: session.id, role: user.role };
    const accessToken = await TokenService.signAccessToken(identity, key);
    return { accessToken, refreshToken, expiresAt: session.expiresAt };
  }

  async function logout(token: string) {
    await Session.updateOne(
      { refreshHash: TokenService.digest(token), revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }

  function verifyAccess(token: string) {
    return TokenService.verifyAccessToken(token, key);
  }

  async function requireLiveSession(identity: Identity) {
    const active = await Session.exists({
      _id: identity.sid,
      userId: identity.sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!active) throw new UnauthorizedError();
  }

  async function profile(id: string): Promise<UserProfileResponseDto> {
    const user = await activeUser(models, id);

    return {
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      language: user.language,
      emailVerified: user.emailVerified,
      role: user.role,
    };
  }

  async function setLanguage(id: string, input: UpdateLanguageRequestDto) {
    const result = await User.updateOne(
      { _id: id, status: AccountConstants.ACTIVE_STATUS },
      { $set: { language: input.language } },
    );
    if (!result.matchedCount) throw new UnauthorizedError();
  }

  return {
    register,
    verifyEmail,
    resend,
    login,
    refresh,
    logout,
    verifyAccess,
    requireLiveSession,
    profile,
    setLanguage,
  };
}

const AuthService = { create, initializeAdmin };

export type AuthServiceInstance = ReturnType<typeof create>;
export type { AuthOptions, SessionCredentials };
export default AuthService;
