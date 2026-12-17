import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { databaseEnv, port } from '@dentcore/config';
import { connectDatabase } from '@dentcore/database';
import { z } from 'zod';

const env = databaseEnv
  .extend({ SMTP_PORT: port.default(1025), MAILPIT_WEB_PORT: port.default(8025) })
  .parse(process.env);

const database = await connectDatabase(env.MONGODB_URI);
console.info('MongoDB replica set has a writable primary.');
await database.destroy();

// Send through SMTP, then verify this run's message through Mailpit's HTTP API.
const from = 'dentcore@example.test';
const to = 'patient@example.test';
const subject = `DentCore infrastructure check ${randomUUID()}`;
execFileSync(
  'curl',
  [
    '--disable',
    '--noproxy',
    '127.0.0.1',
    '--silent',
    '--show-error',
    '--max-time',
    '10',
    '--url',
    `smtp://127.0.0.1:${env.SMTP_PORT}`,
    '--mail-from',
    from,
    '--mail-rcpt',
    to,
    '--upload-file',
    '-',
  ],
  { input: `From: ${from}\r\nTo: ${to}\r\nSubject: ${subject}\r\n\r\nHello from DentCore!\r\n` },
);

const inbox = `http://127.0.0.1:${env.MAILPIT_WEB_PORT}`;
const response = await fetch(`${inbox}/api/v1/messages`, { signal: AbortSignal.timeout(5000) });
if (!response.ok) throw new Error(`Mailpit returned HTTP ${response.status}`);
const inboxSchema = z.object({ messages: z.array(z.object({ Subject: z.string() })) });
const { messages } = inboxSchema.parse(await response.json());
if (!messages.some((message) => message.Subject === subject)) {
  throw new Error('Mailpit did not receive the test message.');
}
console.info(`Mailpit received the test message. Open ${inbox} to view it.`);
