import { en } from './en';
import { tr } from './tr';
import type { CountUnit, Locale, TranslationDictionary } from './types';
import type {
  BackupErrorCode,
  IngestionErrorCode,
  StorageErrorCode,
  TmdbErrorCode,
} from '../types/letterboxd';

export const DICTIONARIES: Record<Locale, TranslationDictionary> = {
  en,
  tr,
};

const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const EN_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TR_LAR_DECADES = new Set([30, 40, 60, 90]);

const regionDisplayNamesCache: Partial<Record<Locale, Intl.DisplayNames | null>> = {};

function getRegionDisplayNames(locale: Locale): Intl.DisplayNames | null {
  if (locale in regionDisplayNamesCache) {
    return regionDisplayNamesCache[locale] ?? null;
  }
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const dn = new Intl.DisplayNames([locale], { type: 'region' });
      regionDisplayNamesCache[locale] = dn;
      return dn;
    }
  } catch {
    regionDisplayNamesCache[locale] = null;
  }
  regionDisplayNamesCache[locale] = null;
  return null;
}

export function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  );
}

export function formatCount(locale: Locale, count: number, unit: CountUnit): string {
  const dict = DICTIONARIES[locale];
  const entry = dict.units[unit];
  const label = locale === 'tr' ? entry.one : count === 1 ? entry.one : entry.other;
  const formattedNumber = count.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US');
  return `${formattedNumber} ${label}`;
}

export function formatMonthShort(locale: Locale, monthIndex0: number): string {
  const dict = DICTIONARIES[locale];
  return dict.monthsShort[monthIndex0] ?? '';
}

export function formatMonthYear(locale: Locale, input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    return '';
  }
  const isoMatch = /^(\d{4})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const mIdx = Number.parseInt(isoMatch[2], 10) - 1;
    const mName = formatMonthShort(locale, mIdx) || isoMatch[2];
    return `${mName} ${isoMatch[1]}`;
  }
  const shortYearMatch = /^([A-Za-z]{3})\s+'(\d{2})$/.exec(trimmed);
  if (shortYearMatch) {
    const mIdx = EN_MONTHS.indexOf(shortYearMatch[1]);
    if (mIdx >= 0) {
      return `${formatMonthShort(locale, mIdx)} '${shortYearMatch[2]}`;
    }
  }
  const fullYearMatch = /^([A-Za-z]{3})\s+(\d{4})$/.exec(trimmed);
  if (fullYearMatch) {
    const mIdx = EN_MONTHS.indexOf(fullYearMatch[1]);
    if (mIdx >= 0) {
      return `${formatMonthShort(locale, mIdx)} ${fullYearMatch[2]}`;
    }
  }
  const singleMonthIdx = EN_MONTHS.indexOf(trimmed);
  if (singleMonthIdx >= 0) {
    return formatMonthShort(locale, singleMonthIdx);
  }
  return trimmed;
}

export function formatWeekdayShort(locale: Locale, dayKeyOrIndex: string | number): string {
  const dict = DICTIONARIES[locale];
  if (typeof dayKeyOrIndex === 'number') {
    return dict.weekdaysShort[dayKeyOrIndex] ?? '';
  }
  const idx = EN_WEEKDAYS.indexOf(dayKeyOrIndex);
  if (idx >= 0) {
    return dict.weekdaysShort[idx];
  }
  return dayKeyOrIndex;
}

export function formatDecade(locale: Locale, decadeInput: string | number): string {
  const num =
    typeof decadeInput === 'number'
      ? decadeInput
      : Number.parseInt(String(decadeInput).replace(/[^0-9]/g, ''), 10);
  if (Number.isNaN(num)) {
    return String(decadeInput);
  }
  if (locale === 'en') {
    return `${num}s`;
  }
  const mod100 = num % 100;
  const suffix = TR_LAR_DECADES.has(mod100) ? "'lar" : "'ler";
  return `${num}${suffix}`;
}

export function formatCountryName(locale: Locale, iso: string, fallbackName: string): string {
  const normalized = iso.trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(normalized)) {
    const dn = getRegionDisplayNames(locale);
    if (dn) {
      try {
        const localized = dn.of(normalized);
        if (localized && localized.toUpperCase() !== normalized) {
          return localized;
        }
      } catch {
        return fallbackName || normalized;
      }
    }
  }
  return fallbackName || normalized;
}

export function formatGenreName(locale: Locale, genre: string): string {
  const dict = DICTIONARIES[locale];
  return dict.genres[genre] ?? genre;
}

function parseIsoParts(iso: string): { year: number; monthIdx: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) {
    return null;
  }
  const year = Number.parseInt(m[1], 10);
  const monthIdx = Number.parseInt(m[2], 10) - 1;
  const day = Number.parseInt(m[3], 10);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) {
    return null;
  }
  return { year, monthIdx, day };
}

export function formatCompactDateRange(
  startIso: string,
  endIso: string,
  locale: Locale,
): string {
  const start = parseIsoParts(startIso);
  const end = parseIsoParts(endIso);
  if (!start || !end) {
    return startIso === endIso ? startIso : `${startIso} – ${endIso}`;
  }
  const m1 = formatMonthShort(locale, start.monthIdx);
  const m2 = formatMonthShort(locale, end.monthIdx);

  if (start.year === end.year && start.monthIdx === end.monthIdx && start.day === end.day) {
    return locale === 'tr' ? `${start.day} ${m1} ${start.year}` : `${m1} ${start.day}, ${start.year}`;
  }
  if (start.year === end.year && start.monthIdx === end.monthIdx) {
    return locale === 'tr'
      ? `${start.day}–${end.day} ${m1} ${start.year}`
      : `${m1} ${start.day}–${end.day}, ${start.year}`;
  }
  if (start.year === end.year) {
    return locale === 'tr'
      ? `${start.day} ${m1} – ${end.day} ${m2} ${start.year}`
      : `${m1} ${start.day} – ${m2} ${end.day}, ${start.year}`;
  }
  return locale === 'tr'
    ? `${start.day} ${m1} ${start.year} – ${end.day} ${m2} ${end.year}`
    : `${m1} ${start.day}, ${start.year} – ${m2} ${end.day}, ${end.year}`;
}

export function resolveStorageError(
  dict: TranslationDictionary,
  code: StorageErrorCode,
): string {
  return code === 'QUOTA_EXCEEDED'
    ? dict.storageBanner.quotaExceeded
    : dict.storageBanner.saveError;
}

export function resolveBackupError(
  dict: TranslationDictionary,
  code: BackupErrorCode | 'IMPORT_FAILED',
): string {
  switch (code) {
    case 'INVALID_BACKUP_FORMAT':
      return dict.storageBanner.invalidBackupFormat;
    case 'EMPTY_BACKUP_DATA':
      return dict.storageBanner.emptyBackupData;
    case 'INVALID_DATASET':
      return dict.storageBanner.invalidDataset;
    case 'INVALID_METADATA_CACHE':
      return dict.storageBanner.invalidMetadataCache;
    default:
      return dict.settings.importFailed;
  }
}

export function resolveIngestionError(
  dict: TranslationDictionary,
  code: IngestionErrorCode,
): string {
  return code === 'NO_VALID_FILES'
    ? dict.uploadModal.noValidFiles
    : dict.uploadModal.parseError;
}

export function resolveTmdbError(
  dict: TranslationDictionary,
  code: TmdbErrorCode,
): string {
  switch (code) {
    case 'MISSING_KEY':
      return dict.tmdbErrors.missingKey;
    case 'UNAUTHORIZED':
      return dict.tmdbErrors.unauthorized;
    case 'RATE_LIMIT':
      return dict.tmdbErrors.rateLimit;
    case 'NETWORK_ERROR':
      return dict.tmdbErrors.networkError;
    default:
      return dict.tmdbErrors.apiError;
  }
}
