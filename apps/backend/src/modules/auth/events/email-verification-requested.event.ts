import type { Language } from '@dentcore/contracts';

export interface EmailVerificationRequested {
  readonly email: string;
  readonly language: Language;
  readonly token: string;
  readonly validForHours: number;
}

export interface AuthEvents {
  EmailVerificationRequested: EmailVerificationRequested;
}
