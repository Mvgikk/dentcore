import { expect, test } from '@playwright/test';

test('a guest chooses a treatment first and keeps the pair in English after reload', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Zabiegi' }).click();
  const fluoride = page.getByRole('link', { name: /Fluoryzacja/ });
  await expect(fluoride).toContainText('15 min');
  await expect(fluoride).toContainText(/90\s*PLN/);
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  const english = page.getByRole('link', { name: /Fluoride treatment/ });
  await expect(english).toContainText('Nałożenie lakieru fluorkowego');
  await english.click();
  await expect(page.getByRole('heading', { name: 'Choose a dentist' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Marek Kalinowski/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Lena Bielska/ })).toBeVisible();
  await page.getByRole('link', { name: /Julia Wolska/ }).click();
  const summary = page.getByRole('complementary', { name: 'Your selection' });
  await expect(summary).toContainText('Selection complete');
  await page.reload();
  await expect(summary).toContainText('Julia Wolska');
  await expect(summary).toContainText('Fluoride treatment');
  await page.getByRole('button', { name: 'PL', exact: true }).click();
  await expect(page.getByRole('complementary')).toContainText('Fluoryzacja');
  await expect(page.getByRole('status')).toContainText('Wybór gotowy');
});

test('a mobile guest chooses a dentist first and can restart from the summary', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/dentists');
  await page.getByRole('link', { name: /Marek Kalinowski/ }).click();
  await expect(page.getByRole('heading', { name: 'Wybierz zabieg' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Higienizacja/ })).toHaveCount(0);
  await page.getByText('Twój wybór', { exact: true }).click();
  await page.getByRole('link', { name: /Usunięcie zęba/ }).click();
  const summary = page.getByRole('complementary');
  await expect(summary.getByRole('status')).toBeVisible();
  await expect(summary).toContainText('Marek Kalinowski');
  await expect(summary).toContainText('Usunięcie zęba');
  await expect(summary).toContainText('60 min');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await summary.getByRole('link', { name: 'Zacznij od nowa' }).click();
  await expect(page).toHaveURL('/dentists');
  await expect(page.getByRole('link', { name: /Julia Wolska/ })).toBeVisible();
});

test('an incompatible pair in a shared URL cannot produce a completed selection', async ({
  page,
}) => {
  await page.goto('/dentists');
  await page.getByRole('link', { name: /Julia Wolska/ }).click();
  await expect(page).toHaveURL(/\/treatments\?dentist=[a-f0-9]{24}$/);
  const dentist = new URL(page.url()).searchParams.get('dentist');
  await page.getByRole('navigation').getByRole('link', { name: 'Zabiegi' }).click();
  await page.getByRole('link', { name: /Usunięcie zęba/ }).click();
  await expect(page).toHaveURL(/\/dentists\?treatment=[a-f0-9]{24}$/);
  await page.goto(`${page.url()}&dentist=${dentist}`);
  await expect(page.getByRole('alert')).toContainText('Ten wybór nie jest już dostępny');
  await page.getByRole('link', { name: 'Zacznij od nowa' }).click();
  await expect(page.getByRole('heading', { name: 'Wybierz dentystę' })).toBeVisible();
});
