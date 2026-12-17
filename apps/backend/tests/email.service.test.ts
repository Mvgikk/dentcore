import { expect, it, vi } from 'vitest';
import { smtpConfigSchema } from '../src/config/smtp.config.ts';
import { EmailDeliveryError } from '../src/modules/notifications/errors/email-delivery.error.ts';
import EmailService from '../src/modules/notifications/services/email.service.ts';

const { sendMail, createTransport } = vi.hoisted(() => {
  const sendMail = vi.fn();
  return { sendMail, createTransport: vi.fn(() => ({ sendMail })) };
});

vi.mock('nodemailer', () => ({ default: { createTransport } }));

const message = { to: 'patient@example.test', subject: 'Test', text: 'Hello' };

it('parses SMTP settings and reuses the configured transport for plain text and HTML', async () => {
  const config = smtpConfigSchema.parse({
    SMTP_HOST: 'mail.example.test',
    SMTP_PORT: '2525',
    SMTP_SECURE: 'false',
    SMTP_FROM: 'clinic@example.test',
  });
  sendMail.mockResolvedValue({ accepted: [message.to], rejected: [] });
  const email = EmailService.create(config);
  await email.send(message);
  await email.send({ ...message, html: '<p>Hello</p>' });
  expect(createTransport).toHaveBeenCalledTimes(1);
  expect(createTransport).toHaveBeenCalledWith(
    expect.objectContaining({ host: 'mail.example.test', port: 2525, secure: false }),
  );
  expect(sendMail).toHaveBeenLastCalledWith({
    ...message,
    from: 'clinic@example.test',
    html: '<p>Hello</p>',
  });
});

it('rejects unaccepted mail and discards sensitive transport details', async () => {
  const email = EmailService.create(smtpConfigSchema.parse({}));
  sendMail.mockResolvedValueOnce({ accepted: [], rejected: [message.to] });
  await expect(email.send(message)).rejects.toBeInstanceOf(EmailDeliveryError);
  sendMail.mockRejectedValueOnce(new Error(`SMTP rejected ${message.to}`));
  await expect(email.send(message)).rejects.toMatchObject({ message: 'Email delivery failed.' });
});
