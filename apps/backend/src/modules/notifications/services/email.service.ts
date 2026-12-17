import nodemailer from 'nodemailer';
import type { SmtpConfig } from '../../../config/smtp.config.ts';
import { EmailDeliveryError } from '../errors/email-delivery.error.ts';
import { MailConstants } from '../notifications.constants.ts';
import type { EmailTemplate } from '../templates/email-template.types.ts';

interface EmailMessage extends EmailTemplate {
  to: string;
}

function create(config: SmtpConfig) {
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    connectionTimeout: MailConstants.CONNECTION_TIMEOUT_MS,
    socketTimeout: MailConstants.SOCKET_TIMEOUT_MS,
  });

  async function send(message: EmailMessage) {
    let result;
    try {
      result = await transporter.sendMail({
        from: config.from,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
    } catch {
      // Transport errors can contain recipient and message details.
      throw new EmailDeliveryError();
    }
    if (!result.accepted.length || result.rejected.length) throw new EmailDeliveryError();
  }

  return { send };
}

const EmailService = { create };

export type EmailServiceInstance = ReturnType<typeof create>;
export default EmailService;
