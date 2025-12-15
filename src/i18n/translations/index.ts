export { en, type TranslationKeys } from './en';
export { it } from './it';
export { es } from './es';

export type Language = 'en' | 'it' | 'es';

export const languages: { code: Language; name: string; flag: string; nativeName: string }[] = [
  { code: 'en', name: 'English', flag: '🇬🇧', nativeName: 'English' },
  { code: 'it', name: 'Italian', flag: '🇮🇹', nativeName: 'Italiano' },
  { code: 'es', name: 'Spanish', flag: '🇪🇸', nativeName: 'Español' },
];

export const DEFAULT_LANGUAGE: Language = 'en';
