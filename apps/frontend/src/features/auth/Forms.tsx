import {
  loginRequestSchema,
  registerRequestSchema,
  type ApiResponse,
  type Language,
  type RegisterRequestDto,
  type RegisterResponseDto,
} from '@dentcore/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, MailCheck } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { login, publicApi } from '../../lib/api';
import { Problem } from './Account';
import styles from '../../App.module.scss';

// Language comes from the header switch, not an editable form field.
const registerFormSchema = registerRequestSchema.omit({ language: true });

function Field({
  error,
  name,
  ...props
}: ComponentProps<'input'> & { name: string; error: string | undefined }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const password = name === 'password';
  const Toggle = visible ? EyeOff : Eye;
  return (
    <div className={styles.field}>
      <label htmlFor={name}>{t(name)}</label>
      <div className={styles.input}>
        {name === 'email' && <Mail size={18} aria-hidden />}
        {password && <LockKeyhole size={18} aria-hidden />}
        <input
          id={name}
          name={name}
          {...props}
          type={password && visible ? 'text' : props.type}
          aria-invalid={!!error}
          aria-describedby={`${name}-hint`}
          required
        />
        {password && (
          <button
            type="button"
            aria-label={t(visible ? 'hide' : 'show')}
            onClick={() => setVisible(!visible)}
          >
            <Toggle size={19} aria-hidden />
          </button>
        )}
      </div>
      <small id={`${name}-hint`} className={error ? styles.error : undefined}>
        {error ? t(error) : props.autoComplete === 'new-password' && t('passwordHint')}
      </small>
    </div>
  );
}

export function LoginForm() {
  const { t } = useTranslation();
  const [problem, setProblem] = useState<unknown>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginRequestSchema),
    defaultValues: { rememberMe: false },
  });
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      await login(values);
    } catch (error) {
      setProblem(error);
    }
  });
  return (
    <>
      <h1>{t('signIn')}</h1>
      <p>{t('signInHint')}</p>
      <form onSubmit={submit} noValidate>
        <Field
          {...register('email')}
          autoComplete="email"
          type="email"
          error={errors.email && 'emailInvalid'}
        />
        <Field
          {...register('password')}
          autoComplete="current-password"
          type="password"
          error={
            errors.password &&
            (errors.password.type === 'too_big' ? 'passwordHint' : 'passwordRequired')
          }
        />
        <label className={styles.remember}>
          <input type="checkbox" {...register('rememberMe')} />
          {t('remember')}
        </label>
        {!!problem && <Problem error={problem} />}
        <button className={styles.primary} disabled={isSubmitting}>
          {t('signIn')} <ArrowRight size={19} aria-hidden />
        </button>
      </form>
      <p className={styles.switch}>
        {t('newPatient')} <Link to="/register">{t('register')}</Link>
      </p>
    </>
  );
}

export function RegisterForm({ language }: { language: Language }) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState<unknown>();
  const [recipient, setRecipient] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerFormSchema),
  });
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      const input: RegisterRequestDto = { ...values, language };
      await publicApi.post<ApiResponse<RegisterResponseDto>>('/auth/register', input);
      setRecipient(values.email);
    } catch (error) {
      setProblem(error);
    }
  });

  if (recipient)
    return (
      <>
        <MailCheck className={styles.badge} aria-hidden />
        <h1>{t('inbox')}</h1>
        <p>{t('sent', { email: recipient })}</p>
        <p>{t('beforeVerify')}</p>
        <Link to="/" className={styles.primary}>
          {t('signIn')} <ArrowRight size={19} aria-hidden />
        </Link>
      </>
    );
  return (
    <>
      <h1>{t('register')}</h1>
      <p>{t('registerHint')}</p>
      <form onSubmit={submit} noValidate>
        <div className={styles.names}>
          <Field
            {...register('firstName')}
            autoComplete="given-name"
            error={errors.firstName && 'nameInvalid'}
          />
          <Field
            {...register('lastName')}
            autoComplete="family-name"
            error={errors.lastName && 'nameInvalid'}
          />
        </div>
        <Field
          {...register('email')}
          autoComplete="email"
          type="email"
          error={errors.email && 'emailInvalid'}
        />
        <Field
          {...register('password')}
          autoComplete="new-password"
          type="password"
          error={errors.password && 'passwordHint'}
        />
        {!!problem && <Problem error={problem} />}
        <button className={styles.primary} disabled={isSubmitting}>
          {t('register')} <ArrowRight size={19} aria-hidden />
        </button>
      </form>
      <p className={styles.switch}>
        {t('alreadyRegistered')} <Link to="/">{t('signIn')}</Link>
      </p>
    </>
  );
}
