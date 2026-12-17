import type {
  Language,
  UpdateLanguageRequestDto,
  UserProfileResponseDto,
  UserRole,
} from '@dentcore/contracts';
import type { AuthModels } from '@dentcore/database';
import { DatabaseConstants } from '../../../common/constants/database.constants.ts';
import { ApiError } from '../../../common/errors/api.error.ts';
import { UnauthorizedError } from '../../../common/errors/unauthorized.error.ts';
import { AccountConstants } from '../users.constants.ts';

interface EmailVerification {
  hash: string;
  expiresAt: Date;
}

interface NewUser {
  firstName: string;
  lastName: string;
  email: string;
  language: Language;
  role: UserRole;
  passwordHash: string;
  verification?: EmailVerification;
}

function verificationFields(verification: EmailVerification) {
  return {
    verificationHash: verification.hash,
    verificationExpiresAt: verification.expiresAt,
  };
}

function create(User: AuthModels['User']) {
  async function createUser(input: NewUser) {
    try {
      await User.create({
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        language: input.language,
        role: input.role,
        passwordHash: input.passwordHash,
        emailVerified: input.role === AccountConstants.ADMIN_ROLE,
        ...(input.verification && verificationFields(input.verification)),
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

  function findById(id: string) {
    return User.findById(id).lean().exec();
  }

  function findByEmail(email: string) {
    return User.findOne({ email }).lean().exec();
  }

  async function getActiveById(id: string) {
    const user = await findById(id);
    if (!user || user.status !== AccountConstants.ACTIVE_STATUS) throw new UnauthorizedError();
    return user;
  }

  async function findLoginCredentials(email: string) {
    const user = await User.findOne({ email, status: AccountConstants.ACTIVE_STATUS }).select(
      '+passwordHash',
    );
    if (!user) return null;
    return { id: user.id, role: user.role, passwordHash: user.passwordHash };
  }

  async function profile(id: string): Promise<UserProfileResponseDto> {
    const user = await getActiveById(id);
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

  async function markEmailVerified(hash: string) {
    const result = await User.updateOne(
      {
        verificationHash: hash,
        verificationExpiresAt: { $gt: new Date() },
        emailVerified: false,
        status: AccountConstants.ACTIVE_STATUS,
      },
      {
        $set: { emailVerified: true },
        $unset: { verificationHash: 1, verificationExpiresAt: 1 },
      },
    );
    return result.matchedCount > 0;
  }

  async function replaceEmailVerification(id: string, verification: EmailVerification) {
    const user = await User.findOneAndUpdate(
      { _id: id, status: AccountConstants.ACTIVE_STATUS, emailVerified: false },
      { $set: verificationFields(verification) },
    );
    if (!user) return null;
    return { email: user.email, language: user.language };
  }

  return {
    createUser,
    findById,
    findByEmail,
    getActiveById,
    findLoginCredentials,
    profile,
    setLanguage,
    markEmailVerified,
    replaceEmailVerification,
  };
}

const UsersService = { create };

export type UsersServiceInstance = ReturnType<typeof create>;
export default UsersService;
