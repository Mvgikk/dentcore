import { expect, it } from 'vitest';
import EmailVerificationTemplate from '../src/modules/notifications/templates/email-verification/email-verification.template.ts';

const verificationLink = 'https://clinic.example.test/verify-email#example';

it.each([
  [1, '1 godzinę'],
  [12, '12 godzin'],
  [24, '24 godziny'],
] as const)('renders the Polish duration for %i hours', (validForHours, duration) => {
  const email = EmailVerificationTemplate.render('pl', { verificationLink, validForHours });
  expect(email.subject).toContain('Potwierdź adres e-mail');
  expect(email.text).toContain(`ważny przez ${duration}.`);
  expect(email.text).toContain(verificationLink);
});

it.each([
  [1, '1 hour'],
  [48, '48 hours'],
] as const)('renders the English duration for %i hours', (validForHours, duration) => {
  const email = EmailVerificationTemplate.render('en', { verificationLink, validForHours });
  expect(email.subject).toContain('Verify your email');
  expect(email.text).toContain(`valid for ${duration}.`);
  expect(email.text).toContain(verificationLink);
});
