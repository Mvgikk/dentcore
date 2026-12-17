import type { Language } from '@dentcore/contracts';
import type { EmailTemplate } from '../email-template.types.ts';
import type { EmailVerificationParams } from './email-verification.types.ts';
import { renderEnglish } from './en.ts';
import { renderPolish } from './pl.ts';

type Renderer = (params: EmailVerificationParams) => EmailTemplate;

const renderers = {
  pl: renderPolish,
  en: renderEnglish,
} satisfies Record<Language, Renderer>;

function render(language: Language, params: EmailVerificationParams) {
  return renderers[language](params);
}

const EmailVerificationTemplate = { render };

export default EmailVerificationTemplate;
