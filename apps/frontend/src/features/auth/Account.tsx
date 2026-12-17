import type { UserProfileResponseDto } from '@dentcore/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { BadgeCheck, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api, errorKey, logout } from '../../lib/api';
import styles from '../../App.module.scss';

export function Problem({ error }: { error: unknown }) {
  const { t } = useTranslation();
  return (
    <p role="alert" className={styles.error}>
      {t([`errors.${errorKey(error)}`, 'errors.FAILED'])}
    </p>
  );
}

export function Account({ user }: { user: UserProfileResponseDto }) {
  const { t } = useTranslation();
  const admin = user.role === 'administrator';
  const access = useQuery({
    queryKey: ['admin', 'access'],
    enabled: admin,
    queryFn: async () => (await api.get<void>('/admin/access')).status,
  });
  const resend = useMutation({ mutationFn: () => api.post<void>('/auth/resend-verification') });
  const signOut = useMutation({ mutationFn: logout });
  const Badge = admin ? ShieldCheck : UserRound;
  return (
    <>
      {admin && !access.isSuccess ? (
        access.isError ? (
          <Problem error={access.error} />
        ) : (
          <p role="status">{t('loading')}</p>
        )
      ) : (
        <>
          <Badge className={styles.badge} aria-hidden />
          <p className={styles.role}>{t(user.role)}</p>
          <h1>{t('welcome', { name: user.firstName })}</h1>
          <p>{user.email}</p>
          {user.emailVerified ? (
            <p className={styles.verified}>
              <BadgeCheck aria-hidden size={21} />
              {t('verified')}
            </p>
          ) : (
            <>
              <p role="status">
                {resend.isSuccess ? t('sent', { email: user.email }) : t('unverified')}
              </p>
              {resend.isError && <Problem error={resend.error} />}
              {!resend.isSuccess && (
                <button
                  className={styles.primary}
                  disabled={resend.isPending}
                  onClick={() => resend.mutate()}
                >
                  {t('resend')}
                </button>
              )}
            </>
          )}
        </>
      )}
      {signOut.isError && <Problem error={signOut.error} />}
      <button
        className={styles.secondary}
        disabled={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        <LogOut size={18} aria-hidden />
        {t('logout')}
      </button>
    </>
  );
}
