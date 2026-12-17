import type { EmailTemplate } from '../email-template.types.ts';
import type { EmailVerificationParams } from './email-verification.types.ts';

const plurals = new Intl.PluralRules('pl');

function hourUnit(hours: number) {
  switch (plurals.select(hours)) {
    case 'one':
      return 'godzinę';
    case 'few':
      return 'godziny';
    default:
      return 'godzin';
  }
}

export function renderPolish(params: EmailVerificationParams): EmailTemplate {
  const hours = params.validForHours;
  return {
    subject: 'DentCore — Potwierdź adres e-mail',
    text: `Potwierdź adres e-mail, aby móc rezerwować wizyty. Link jest ważny przez ${hours} ${hourUnit(hours)}.\n\n${params.verificationLink}`,
  };
}
