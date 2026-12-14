import styles from './App.module.scss';

export function App() {
  return (
    <main className={styles.page}>
      <h1 className={styles.brand}>
        <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path
            d="M24 8C16 3 5 6 6 18c1 9 5 24 11 24 4 0 2-14 7-14s3 14 7 14c6 0 10-15 11-24C43 6 32 3 24 8Z"
            stroke="currentColor"
            strokeWidth="4"
          />
        </svg>
        DentCore
      </h1>
      <p>Rezerwacja wizyt stomatologicznych wkrótce będzie dostępna.</p>
    </main>
  );
}
