import type { SupportedLocale } from '../types/couture';

export const LANG_PREF_COOKIE = 'ml_lang_pref';

export function saveManualLocalePreference(locale: SupportedLocale | string): void {
  if (typeof document === 'undefined') return;
  if (locale !== 'tr' && locale !== 'en' && locale !== 'es') return;
  document.cookie = `${LANG_PREF_COOKIE}=${locale}; path=/; max-age=31536000; SameSite=Lax`;
}
