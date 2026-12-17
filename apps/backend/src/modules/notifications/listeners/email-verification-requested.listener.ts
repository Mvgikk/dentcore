import { ApiError } from '../../../common/errors/api.error.ts';
import type { EmailVerificationRequested } from '../../auth/events/email-verification-requested.event.ts';
import { EmailDeliveryError } from '../errors/email-delivery.error.ts';
import type { EmailServiceInstance } from '../services/email.service.ts';
import EmailVerificationTemplate from '../templates/email-verification/email-verification.template.ts';

interface ListenerOptions {
  emailService: EmailServiceInstance;
  origin: string;
}

export function createEmailVerificationRequestedListener(options: ListenerOptions) {
  return async function handleEmailVerificationRequested(event: EmailVerificationRequested) {
    // The browser keeps the fragment out of the initial HTTP request.
    const verificationLink = `${options.origin}/verify-email#${event.token}`;
    const template = EmailVerificationTemplate.render(event.language, {
      verificationLink,
      validForHours: event.validForHours,
    });

    try {
      await options.emailService.send({ to: event.email, ...template });
    } catch (error) {
      if (!(error instanceof EmailDeliveryError)) throw error;
      throw new ApiError(503, 'MAIL_UNAVAILABLE', 'Sign in and request a new verification email.');
    }
  };
}
