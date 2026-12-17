import nodemailer from 'nodemailer';
import type { Language } from '@dentcore/contracts';

export interface VerificationRecipient {
  email: string;
  language: Language;
}

export type SendVerification = (recipient: VerificationRecipient, token: string) => Promise<void>;

export function verificationMailer(origin: string, port: number): SendVerification {
  const mail = nodemailer.createTransport({
    host: '127.0.0.1',
    port,
    secure: false,
    connectionTimeout: 5000,
    socketTimeout: 10000,
  });
  return async ({ email, language }, token) => {
    // Fragments stay in the browser, out of HTTP request URLs and server logs.
    const link = `${origin}/verify-email#${token}`;
    const polish = language === 'pl';
    await mail.sendMail({
      from: 'DentCore <dentcore@example.test>',
      to: email,
      subject: polish ? 'DentCore — Potwierdź adres e-mail' : 'DentCore — Verify your email',
      text: polish
        ? `Potwierdź adres e-mail, aby móc rezerwować wizyty. Link jest ważny przez 24 godziny.\n\n${link}`
        : `Verify your email address to book appointments. This link is valid for 24 hours.\n\n${link}`,
    });
  };
}
