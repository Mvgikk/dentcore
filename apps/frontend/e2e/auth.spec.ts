import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('a patient registers, verifies through Mailpit, restores a session and signs out', async ({
  page,
  request,
  baseURL,
}) => {
  const email = `patient-${randomUUID()}@example.test`;
  const password = randomUUID();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Zaloguj się' })).toBeVisible();
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.getByRole('link', { name: 'Create account' }).click();
  await page.getByLabel('First name').fill('Anna');
  await page.getByLabel('Last name').fill('Nowak');
  await page.getByLabel('Email address').fill('invalid');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();

  const inbox = `http://127.0.0.1:${process.env.MAILPIT_WEB_PORT ?? 8025}/api/v1`;
  const { messages } = await (
    await request.get(`${inbox}/search`, { params: { query: `to:${email}` } })
  ).json();
  expect(messages).toHaveLength(1);
  const message = await (await request.get(`${inbox}/message/${messages[0].ID}`)).json();
  expect(message.Subject).toContain('Verify your email');
  expect(message.Text).toContain('valid for 24 hours');
  const link = message.Text.trim().split('\n').at(-1);
  expect(link).toMatch(`${baseURL}/verify-email#`);
  await page.goto(link);
  await page.getByRole('button', { name: 'Verify email address' }).click();
  await expect(page.getByRole('heading', { name: 'Email address verified' })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click();
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome, Anna!' })).toBeVisible();
  await expect(page.getByText('Email address verified')).toBeVisible();
  await page.getByRole('button', { name: 'PL', exact: true }).click();
  await expect(page.getByText('Witaj, Anna!')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Witaj, Anna!')).toBeVisible();
  await page.getByRole('button', { name: 'Wyloguj się' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});
