import { Schema, type Connection, type InferSchemaType } from 'mongoose';

const userSchema = new Schema(
  {
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['patient', 'administrator'], required: true },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    language: { type: String, enum: ['pl', 'en'], default: 'pl' },
    emailVerified: { type: Boolean, default: false },
    verificationHash: { type: String, unique: true, sparse: true, select: false },
    verificationExpiresAt: { type: Date, select: false },
  },
  { timestamps: true },
);

const sessionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  refreshHash: { type: String, required: true, unique: true, select: false },
  createdAt: { type: Date, required: true },
  lastRefreshedAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
  revokedAt: Date,
  rememberMe: { type: Boolean, required: true },
  device: { type: String, required: true },
});

export type UserProfile = Pick<
  InferSchemaType<typeof userSchema>,
  'firstName' | 'lastName' | 'email' | 'role' | 'language' | 'emailVerified'
>;

export async function initAuthModels(connection: Connection) {
  const User = connection.model('User', userSchema);
  const Session = connection.model('Session', sessionSchema);
  // Wait for unique indexes before accepting concurrent registrations or logins.
  await Promise.all([User.init(), Session.init()]);
  return { User, Session };
}

export type AuthModels = Awaited<ReturnType<typeof initAuthModels>>;
