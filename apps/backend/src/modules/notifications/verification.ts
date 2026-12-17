import nodemailer from 'nodemailer';
import type { Language } from '@dentcore/contracts';
import { MailConstants } from './notifications.constants.ts';

export interface VerificationRecipient {
  email: string;
  language: Language;
}

export type SendVerification = (
  recipient: VerificationRecipient,
  token: string,
  validForHours: number,
) => Promise<void>;

export function verificationMailer(origin: string, port: number): SendVerification {
  const mail = nodemailer.createTransport({
    host: '127.0.0.1',
    port,
    secure: false,
    connectionTimeout: MailConstants.CONNECTION_TIMEOUT_MS,
    socketTimeout: MailConstants.SOCKET_TIMEOUT_MS,
  });
  return async function sendVerification({ email, language }, token, validForHours) {
    // Fragments stay in the browser, out of HTTP request URLs and server logs.
    const link = `${origin}/verify-email#${token}`;
    const polish = language === 'pl';
    await mail.sendMail({
      from: 'DentCore <dentcore@example.test>',
      to: email,
      subject: polish ? 'DentCore — Potwierdź adres e-mail' : 'DentCore — Verify your email',
      text: polish
        ? `Potwierdź adres e-mail, aby móc rezerwować wizyty. Link jest ważny przez ${validForHours} godziny.\n\n${link}`
        : `Verify your email address to book appointments. This link is valid for ${validForHours} hours.\n\n${link}`,
    });
  };
}
