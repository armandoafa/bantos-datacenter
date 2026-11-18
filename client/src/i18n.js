import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';

const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('bantos_lang') : null;

// La clave de traducción ES el texto en español: si falta en en.json se muestra el español (sin textos rotos).
i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: saved === 'en' ? 'en' : 'es',
  fallbackLng: 'es',
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
  returnEmptyString: false
});

export const setLanguage = (lng) => {
  localStorage.setItem('bantos_lang', lng);
  document.documentElement.lang = lng;
  i18n.changeLanguage(lng);
};
document.documentElement.lang = i18n.language;

export default i18n;
