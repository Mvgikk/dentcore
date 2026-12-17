import type { EmailTemplate } from '../email-template.types.ts';
import type { EmailVerificationParams } from './email-verification.types.ts';

export function renderEnglish(params: EmailVerificationParams): EmailTemplate {
  const hours = params.validForHours;
  const unit = hours === 1 ? 'hour' : 'hours';
  return {
    subject: 'DentCore — Verify your email',
    text: `Verify your email address to book appointments. This link is valid for ${hours} ${unit}.\n\n${params.verificationLink}`,
  };
}
