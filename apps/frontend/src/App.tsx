import type { Language, UpdateLanguageRequestDto } from '@dentcore/contracts';
import { useMutation } from '@tanstack/react-query';
import { Globe2 } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, NavLink, Outlet, Route, Routes } from 'react-router';
import clinic from './assets/clinic.svg';
import { Account, Problem } from './features/auth/Account';
import { useProfile } from './features/auth/profile';
import { api, queryClient, profileKey } from './lib/api';
import styles from './App.module.scss';

const LoginForm = lazy(async () => ({
  default: (await import('./features/auth/Forms')).LoginForm,
}));
const RegisterForm = lazy(async () => ({
  default: (await import('./features/auth/Forms')).RegisterForm,
}));
const VerifyEmail = lazy(async () => ({
  default: (await import('./features/auth/VerifyEmail')).VerifyEmail,
}));
const Catalogue = lazy(async () => ({
  default: (await import('./features/catalogue/Catalogue')).Catalogue,
}));

export function App() {
  const { t, i18n } = useTranslation();
  const profile = useProfile();
  const user = profile.data;
  const language = user?.language ?? (localStorage.getItem('language') === 'en' ? 'en' : 'pl');
  const changeLanguage = useMutation({
    mutationFn: async (next: Language) => {
      if (user) {
        const input: UpdateLanguageRequestDto = { language: next };
        await api.patch<void>('/users/me', input);
        await queryClient.invalidateQueries({ queryKey: profileKey });
      } else {
        localStorage.setItem('language', next);
        await i18n.changeLanguage(next);
      }
    },
  });

  useEffect(() => {
    if (i18n.language !== language) void i18n.changeLanguage(language);
    document.documentElement.lang = language;
    document.title = i18n.t('title', { lng: language });
  }, [i18n, language]);

  const home = user ? <Account user={user} /> : <LoginForm />;
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} to="/">
          <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <path
              d="M24 8C16 3 5 6 6 18c1 9 5 24 11 24 4 0 2-14 7-14s3 14 7 14c6 0 10-15 11-24C43 6 32 3 24 8Zm0 0 5 2"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>
          <span>
            Dent<span>Core</span>
          </span>
        </Link>
        <nav className={styles.navigation}>
          <NavLink to="/treatments">{t('treatments')}</NavLink>
          <NavLink to="/dentists">{t('dentists')}</NavLink>
          <NavLink to="/" end>
            {t(user ? 'account' : 'signIn')}
          </NavLink>
        </nav>
        <div className={styles.languages} role="group" aria-label={t('languages')}>
          <Globe2 size={18} aria-hidden />
          {(['pl', 'en'] as const).map((lng) => (
            <button
              type="button"
              key={lng}
              aria-pressed={language === lng}
              disabled={changeLanguage.isPending || profile.isPending}
              onClick={() => changeLanguage.mutate(lng)}
            >
              {lng.toUpperCase()}
            </button>
          ))}
        </div>
      </header>
      <Suspense fallback={<p role="status">{t('loading')}</p>}>
        <Routes>
          <Route path="/treatments" element={<Catalogue page="treatments" language={language} />} />
          <Route path="/dentists" element={<Catalogue page="dentists" language={language} />} />
          <Route
            element={
              <main className={styles.main}>
                <aside className={styles.art}>
                  <img src={clinic} alt="" />
                  <h2>{t('clinic')}</h2>
                  <p>{t('caption')}</p>
                </aside>
                <section className={styles.content}>
                  {profile.isPending ? (
                    <p role="status">{t('loading')}</p>
                  ) : profile.isError ? (
                    <>
                      <Problem error={profile.error} />
                      <button className={styles.primary} onClick={() => void profile.refetch()}>
                        {t('retry')}
                      </button>
                    </>
                  ) : (
                    <Outlet />
                  )}
                </section>
              </main>
            }
          >
            <Route path="/" element={home} />
            <Route
              path="/register"
              element={user ? <Navigate to="/" replace /> : <RegisterForm language={language} />}
            />
            <Route path="/verify-email" element={<VerifyEmail signedIn={!!user} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
      {changeLanguage.isError && <Problem error={changeLanguage.error} />}
    </div>
  );
}
