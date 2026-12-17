import { verifyEmailRequestSchema, type VerifyEmailRequestDto } from '@dentcore/contracts';
import { useMutation } from '@tanstack/react-query';
import { MailCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { profileKey, publicApi, queryClient } from '../../lib/api';
import { Problem } from './Account';
import styles from '../../App.module.scss';

export function VerifyEmail({ signedIn }: { signedIn: boolean }) {
  const { t } = useTranslation();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const verification = verifyEmailRequestSchema.safeParse({ token: hash.slice(1) });
  const verify = useMutation({
    mutationFn: async (input: VerifyEmailRequestDto) => {
      await publicApi.post<void>('/auth/verify-email', input);
      if (signedIn) await queryClient.invalidateQueries({ queryKey: profileKey });
      void navigate('/verify-email', { replace: true });
    },
  });
  return (
    <>
      <MailCheck className={styles.badge} aria-hidden />
      <h1>{t(verify.isSuccess ? 'verified' : 'verify')}</h1>
      {verify.isSuccess ? (
        <p>{t('verifiedHint')}</p>
      ) : !verification.success ? (
        <p role="alert" className={styles.error}>
          {t('errors.INVALID_LINK')}
        </p>
      ) : (
        <>
          <p>{t('verifyHint')}</p>
          {verify.isError && <Problem error={verify.error} />}
          <button
            className={styles.primary}
            disabled={verify.isPending}
            onClick={() => verify.mutate(verification.data)}
          >
            {t('verify')}
          </button>
        </>
      )}
      <p>
        <Link to="/">{t(signedIn ? 'back' : 'signIn')}</Link>
      </p>
    </>
  );
}
