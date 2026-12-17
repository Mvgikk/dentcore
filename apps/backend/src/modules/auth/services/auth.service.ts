import type {
  LoginRequestDto,
  RegisterRequestDto,
  VerifyEmailRequestDto,
} from '@dentcore/contracts';
import type { AuthModels } from '@dentcore/database';
import { TimeConstants } from '../../../common/constants/time.constants.ts';
import { ApiError } from '../../../common/errors/api.error.ts';
import { UnauthorizedError } from '../../../common/errors/unauthorized.error.ts';
import type { SendVerification, VerificationRecipient } from '../../notifications/verification.ts';
import type { UsersServiceInstance } from '../../users/services/users.service.ts';
import { AccountConstants } from '../../users/users.constants.ts';
import { SessionConstants, TokenConstants } from '../auth.constants.ts';
import PasswordService from './passwords.service.ts';
import TokenService, { type Identity } from './tokens.service.ts';

interface AuthOptions {
  users: UsersServiceInstance;
  Session: AuthModels['Session'];
  key: Uint8Array;
  sendVerification: SendVerification;
}

// Internal result: only the access token belongs in the JSON response.
interface SessionCredentials {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

function prepareVerification(token: string) {
  const lifetimeMs = TokenConstants.VERIFICATION_TTL_HOURS * TimeConstants.HOUR_MS;
  return {
    hash: TokenService.digest(token),
    expiresAt: new Date(Date.now() + lifetimeMs),
  };
}

async function prepareAccount(input: RegisterRequestDto) {
  const passwordHash = await PasswordService.hash(input.password);
  return {
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    language: input.language,
    passwordHash,
  };
}

async function initializeAdmin(users: UsersServiceInstance, input: RegisterRequestDto) {
  const account = await prepareAccount(input);
  await users.createUser({ ...account, role: AccountConstants.ADMIN_ROLE });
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

function create(options: AuthOptions) {
  const { users, Session } = options;

  async function register(input: RegisterRequestDto) {
    const account = await prepareAccount(input);
    const token = TokenService.generateOpaqueToken();
    await users.createUser({
      ...account,
      role: AccountConstants.PATIENT_ROLE,
      verification: prepareVerification(token),
    });
    const recipient = { email: input.email, language: input.language };
    await deliver(options.sendVerification, recipient, token);
  }

  async function verifyEmail(input: VerifyEmailRequestDto) {
    const verified = await users.markEmailVerified(TokenService.digest(input.token));
    if (!verified) {
      throw new ApiError(422, 'INVALID_LINK', 'The verification link is invalid or expired.');
    }
  }

  async function resend(userId: string) {
    const token = TokenService.generateOpaqueToken();
    const verification = prepareVerification(token);
    const recipient = await users.replaceEmailVerification(userId, verification);
    if (recipient) await deliver(options.sendVerification, recipient, token);
  }

  async function login(input: LoginRequestDto, device: string): Promise<SessionCredentials> {
    const user = await users.findLoginCredentials(input.email);
    const passwordMatches = await PasswordService.matches(input.password, user?.passwordHash);
    if (!passwordMatches || !user) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
    }
    const refreshToken = TokenService.generateOpaqueToken();
    const now = new Date();
    const lifetimeMs = input.rememberMe
      ? SessionConstants.REMEMBER_ME_TTL_MS
      : SessionConstants.STANDARD_TTL_MS;
    const expiresAt = new Date(now.getTime() + lifetimeMs);
    const session = await Session.create({
      userId: user.id,
      refreshHash: TokenService.digest(refreshToken),
      createdAt: now,
      lastRefreshedAt: now,
      expiresAt,
      rememberMe: input.rememberMe,
      device: device.slice(0, SessionConstants.MAX_DEVICE_LENGTH) || 'Unknown',
    });
    const identity = { sub: user.id, sid: session.id, role: user.role };
    const accessToken = await TokenService.signAccessToken(identity, options.key);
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
    const userId = session.userId.toString();
    const user = await users.getActiveById(userId);
    const identity = { sub: userId, sid: session.id, role: user.role };
    const accessToken = await TokenService.signAccessToken(identity, options.key);
    return { accessToken, refreshToken, expiresAt: session.expiresAt };
  }

  async function logout(token: string) {
    await Session.updateOne(
      { refreshHash: TokenService.digest(token), revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }

  function verifyAccess(token: string) {
    return TokenService.verifyAccessToken(token, options.key);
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

  return {
    register,
    verifyEmail,
    resend,
    login,
    refresh,
    logout,
    verifyAccess,
    requireLiveSession,
  };
}

const AuthService = { create, initializeAdmin };

export type AuthServiceInstance = ReturnType<typeof create>;
export type { SessionCredentials };
export default AuthService;
