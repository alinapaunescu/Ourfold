// i18next setup (R15). All user-visible strings live in en.json; English is the only language for now.
import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './en.json';

export const resources = { en: { translation: en } } as const;
export const defaultLanguage = 'en';

function deviceLanguage(): string {
  const code = getLocales()[0]?.languageCode ?? defaultLanguage;
  return code in resources ? code : defaultLanguage;
}

/** The app's single i18next instance, registered with react-i18next. */
const i18n = createInstance();

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources,
    lng: deviceLanguage(),
    fallbackLng: defaultLanguage,
    interpolation: { escapeValue: false }, // React already escapes output
    returnNull: false,
  });
}

export { i18n };
export { useTranslation } from 'react-i18next';
