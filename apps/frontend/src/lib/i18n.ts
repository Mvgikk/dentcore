import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from '../locales/en';
import { pl } from '../locales/pl';

void i18n.use(initReactI18next).init({
  resources: { pl: { translation: pl }, en: { translation: en } },
  lng: localStorage.getItem('language') === 'en' ? 'en' : 'pl',
  fallbackLng: 'pl',
  interpolation: { escapeValue: false },
});
