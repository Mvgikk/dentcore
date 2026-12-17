import { port } from '@dentcore/config';
import { z } from 'zod';

export const smtpConfigSchema = z
  .object({
    SMTP_HOST: z.string().trim().min(1).default('127.0.0.1'),
    SMTP_PORT: port.default(1025),
    SMTP_SECURE: z.enum(['true', 'false']).default('false'),
    SMTP_FROM: z
      .string()
      .trim()
      .min(1)
      .regex(/^[^\r\n]+$/)
      .default('DentCore <dentcore@example.test>'),
  })
  .transform((env) => ({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE === 'true',
    from: env.SMTP_FROM,
  }));

export type SmtpConfig = z.infer<typeof smtpConfigSchema>;
