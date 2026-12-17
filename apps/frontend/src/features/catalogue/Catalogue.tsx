import type { DentistResponseDto, Language, TreatmentResponseDto } from '@dentcore/contracts';
import { ArrowRight, Check, CircleCheck, Clock3, RotateCcw } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import clinic from '../../assets/clinic.svg';
import { useCatalogue } from './useCatalogue';
import styles from './Catalogue.module.scss';

interface CatalogueProps {
  page: 'treatments' | 'dentists';
  language: Language;
}

function TreatmentDetails({ treatment }: { treatment: TreatmentResponseDto }) {
  const { i18n } = useTranslation();
  const price = new Intl.NumberFormat(i18n.language, {
    style: 'currency',
    currency: 'PLN',
    currencyDisplay: 'code',
    minimumFractionDigits: 0,
  }).format(treatment.priceGrosz / 100);
  return (
    <span className={styles.details}>
      <Clock3 size={16} aria-hidden /> {treatment.durationMinutes} min
      <strong>{price}</strong>
    </span>
  );
}

function SelectionSummary({
  dentist,
  treatment,
  page,
}: {
  dentist: DentistResponseDto | undefined;
  treatment: TreatmentResponseDto | undefined;
  page: CatalogueProps['page'];
}) {
  const { t } = useTranslation();
  return (
    <aside className={styles.summary} aria-label={t('catalogue.summary')}>
      <img src={clinic} alt="" />
      <details open>
        <summary>{t('catalogue.summary')}</summary>
        <dl aria-live="polite">
          <dt>{t('catalogue.dentist')}</dt>
          <dd>{dentist ? `${dentist.firstName} ${dentist.lastName}` : t('catalogue.pending')}</dd>
          <dt>{t('catalogue.treatment')}</dt>
          <dd>
            {treatment?.name ?? t('catalogue.pending')}
            {treatment && <TreatmentDetails treatment={treatment} />}
          </dd>
        </dl>
        {dentist && treatment && (
          <div className={styles.complete} role="status">
            <CircleCheck size={19} aria-hidden />
            <strong>{t('catalogue.complete')}</strong>
            <span>{t('catalogue.noBooking')}</span>
          </div>
        )}
        {(dentist || treatment) && (
          <Link className={styles.reset} to={page === 'dentists' ? '/treatments' : '/dentists'}>
            <RotateCcw size={16} aria-hidden />
            {t('catalogue.reset')}
          </Link>
        )}
      </details>
    </aside>
  );
}

export function Catalogue({ page, language }: CatalogueProps) {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const catalogue = useCatalogue(language);
  const showDentists = page === 'dentists';
  const dentistId = params.get('dentist');
  const treatmentId = params.get('treatment');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page, dentistId, treatmentId]);

  if (catalogue.isPending) return <main role="status">{t('loading')}</main>;
  if (catalogue.isError) {
    return (
      <main>
        <p role="alert">{t('catalogue.failed')}</p>
        <button className={styles.retry} onClick={() => void catalogue.refetch()}>
          {t('retry')}
        </button>
      </main>
    );
  }

  const { dentists, treatments } = catalogue.data;
  const dentist = dentists.find((item) => item.id === dentistId);
  const treatment = treatments.find((item) => item.id === treatmentId);
  if (
    (dentistId !== null && !dentist) ||
    (treatmentId !== null && !treatment) ||
    (dentist && treatment && !dentist.treatmentIds.includes(treatment.id))
  ) {
    return (
      <main>
        <p role="alert">{t('catalogue.invalid')}</p>
        <Link to={`/${page}`}>{t('catalogue.reset')}</Link>
      </main>
    );
  }

  const dentistChoices = dentists.filter(
    (item) => !treatment || item.treatmentIds.includes(treatment.id),
  );
  const treatmentChoices = treatments.filter(
    (item) => !dentist || dentist.treatmentIds.includes(item.id),
  );
  let hint = t(showDentists ? 'catalogue.dentistFirst' : 'catalogue.treatmentFirst');
  if (showDentists && treatment) hint = t('catalogue.availableFor', { name: treatment.name });
  if (!showDentists && dentist) {
    hint = t('catalogue.offeredBy', { name: `${dentist.firstName} ${dentist.lastName}` });
  }

  return (
    <main className={styles.catalogue}>
      <header>
        <h1>{t(showDentists ? 'catalogue.chooseDentist' : 'catalogue.chooseTreatment')}</h1>
        <p>{hint}</p>
      </header>
      <SelectionSummary
        key={`${dentistId}:${treatmentId}`}
        dentist={dentist}
        treatment={treatment}
        page={page}
      />
      <div className={styles.choices}>
        {!treatments.length && <p role="status">{t('catalogue.empty')}</p>}
        {showDentists
          ? dentistChoices.map((item) => (
              <Link
                key={item.id}
                className={styles.choice}
                to={
                  treatment
                    ? `/dentists?treatment=${treatment.id}&dentist=${item.id}`
                    : `/treatments?dentist=${item.id}`
                }
                aria-current={dentist === item}
              >
                <span className={styles.avatar} aria-hidden>
                  {item.firstName[0]}
                  {item.lastName[0]}
                </span>
                <span className={styles.info}>
                  <strong>
                    {item.firstName} {item.lastName}
                  </strong>
                  <span className={styles.qualification}>{item.qualifications}</span>
                  <span>{item.biography}</span>
                  <span className={styles.tags}>
                    {item.specializations.map((name) => (
                      <span key={name}>{name}</span>
                    ))}
                  </span>
                </span>
                {dentist === item ? (
                  <Check aria-label={t('catalogue.selected')} />
                ) : (
                  <ArrowRight aria-hidden />
                )}
              </Link>
            ))
          : treatmentChoices.map((item) => (
              <Link
                key={item.id}
                className={styles.choice}
                to={
                  dentist
                    ? `/treatments?dentist=${dentist.id}&treatment=${item.id}`
                    : `/dentists?treatment=${item.id}`
                }
                aria-current={treatment === item}
              >
                <span className={styles.info}>
                  <strong>{item.name}</strong>
                  <span>{item.description}</span>
                  <TreatmentDetails treatment={item} />
                </span>
                {treatment === item ? (
                  <Check aria-label={t('catalogue.selected')} />
                ) : (
                  <ArrowRight aria-hidden />
                )}
              </Link>
            ))}
      </div>
    </main>
  );
}
