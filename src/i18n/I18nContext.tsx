import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadLocale, saveLocale } from '../services/storage';
import {
  DICTIONARIES,
  formatCompactDateRange as formatCompactDateRangeUtil,
  formatCount as formatCountUtil,
  formatCountryName as formatCountryNameUtil,
  formatDecade as formatDecadeUtil,
  formatGenreName as formatGenreNameUtil,
  formatMonthShort as formatMonthShortUtil,
  formatMonthYear as formatMonthYearUtil,
  formatWeekdayShort as formatWeekdayShortUtil,
} from './formatters';
import type { CountUnit, Locale, TranslationDictionary } from './types';

export interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: TranslationDictionary;
  formatCount: (count: number, unit: CountUnit) => string;
  formatMonthShort: (monthIndex0: number) => string;
  formatMonthYear: (input: string) => string;
  formatWeekdayShort: (dayKeyOrIndex: string | number) => string;
  formatDecade: (decadeInput: string | number) => string;
  formatCountryName: (iso: string, fallbackName: string) => string;
  formatGenreName: (genre: string) => string;
  formatCompactDateRange: (startIso: string, endIso: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => loadLocale());

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    saveLocale(next);
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const value = useMemo<I18nContextValue>(() => {
    const t = DICTIONARIES[locale];
    return {
      locale,
      setLocale,
      t,
      formatCount: (count, unit) => formatCountUtil(locale, count, unit),
      formatMonthShort: (monthIndex0) => formatMonthShortUtil(locale, monthIndex0),
      formatMonthYear: (input) => formatMonthYearUtil(locale, input),
      formatWeekdayShort: (dayKeyOrIndex) => formatWeekdayShortUtil(locale, dayKeyOrIndex),
      formatDecade: (decadeInput) => formatDecadeUtil(locale, decadeInput),
      formatCountryName: (iso, fallbackName) => formatCountryNameUtil(locale, iso, fallbackName),
      formatGenreName: (genre) => formatGenreNameUtil(locale, genre),
      formatCompactDateRange: (startIso, endIso) =>
        formatCompactDateRangeUtil(startIso, endIso, locale),
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
