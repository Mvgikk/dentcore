import { expect, it } from 'vitest';
import type { EmailVerificationRequested } from '../src/modules/auth/events/email-verification-requested.event.ts';
import { EmailDeliveryError } from '../src/modules/notifications/errors/email-delivery.error.ts';
import { createEmailVerificationRequestedListener } from '../src/modules/notifications/listeners/email-verification-requested.listener.ts';

const origin = 'https://clinic.example.test';
const event: EmailVerificationRequested = {
  email: 'patient@example.test',
  language: 'pl',
  token: 'example',
  validForHours: 3,
};

it('sends the localized link with the credential only in the URL fragment', async () => {
  const recipients: string[] = [];
  const listener = createEmailVerificationRequestedListener({
    origin,
    emailService: {
      async send(message) {
        recipients.push(message.to);
        expect(message.subject).toContain('Potwierdź adres e-mail');
        expect(message.text).toContain('3 godziny');
        const link = new URL(message.text.trim().split('\n').at(-1)!);
        expect(link.hash).toBe(`#${event.token}`);
        link.hash = '';
        expect(link.href).toBe(`${origin}/verify-email`);
      },
    },
  });
  await listener(event);
  expect(recipients).toEqual([event.email]);
});

it('maps delivery failures to the existing public error without masking other failures', async () => {
  const unexpected = new Error('Unexpected error');
  const listener = createEmailVerificationRequestedListener({
    origin,
    emailService: {
      async send(message) {
        if (message.to === event.email) throw new EmailDeliveryError();
        throw unexpected;
      },
    },
  });
  await expect(listener(event)).rejects.toMatchObject({
    status: 503,
    code: 'MAIL_UNAVAILABLE',
    message: 'Sign in and request a new verification email.',
  });
  await expect(listener({ ...event, email: 'other@example.test' })).rejects.toBe(unexpected);
});
