import type {
  BackupErrorCode,
  BackupPayload,
  BoxdLensDataset,
  MetadataCache,
  StorageErrorCode,
  UserSettings,
} from '../types/letterboxd';
import type { Locale } from '../i18n/types';

export const CURRENT_DATASET_SCHEMA_VERSION = 2;

export class BackupParseError extends Error {
  readonly code: BackupErrorCode;

  constructor(code: BackupErrorCode) {
    super(code);
    this.name = 'BackupParseError';
    this.code = code;
  }
}

export const STORAGE_KEYS = {
  DATA: 'boxdlens_data_v1',
  META_CACHE: 'boxdlens_meta_cache_v1',
  SETTINGS: 'boxdlens_settings_v1',
  TUTORIAL_SEEN: 'boxdlens_tutorial_seen_v1',
  LOCALE: 'boxdlens_locale_v1',
} as const;

export const DEFAULT_SETTINGS: UserSettings = {
  tmdbCredential: '',
  defaultMinDirectorFilms: 2,
};

export interface StorageSaveResult {
  ok: boolean;
  quotaExceeded: boolean;
  errorCode: StorageErrorCode | null;
}

function isQuotaError(err: unknown): boolean {
  if (!(err instanceof DOMException)) {
    return false;
  }
  return (
    err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 ||
    err.code === 1014
  );
}

function safeWrite(key: string, value: unknown): StorageSaveResult {
  try {
    const serialized = JSON.stringify(value);
    window.localStorage.setItem(key, serialized);
    return { ok: true, quotaExceeded: false, errorCode: null };
  } catch (err) {
    if (isQuotaError(err)) {
      return {
        ok: false,
        quotaExceeded: true,
        errorCode: 'QUOTA_EXCEEDED',
      };
    }
    return {
      ok: false,
      quotaExceeded: false,
      errorCode: 'SAVE_ERROR',
    };
  }
}

function safeRead<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function isValidDataset(value: unknown): value is BoxdLensDataset {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const d = value as Partial<BoxdLensDataset>;
  if (
    !Array.isArray(d.watched) ||
    !Array.isArray(d.diary) ||
    !Array.isArray(d.watchlist) ||
    !Array.isArray(d.reviews)
  ) {
    return false;
  }
  if (!d.profile || typeof d.profile !== 'object' || typeof d.profile.username !== 'string') {
    return false;
  }
  if (!d.social || typeof d.social !== 'object' || typeof d.social.likedFilmsCount !== 'number') {
    return false;
  }
  return true;
}

export function loadDataset(): BoxdLensDataset | null {
  const raw = safeRead<unknown>(STORAGE_KEYS.DATA);
  if (!isValidDataset(raw)) {
    return null;
  }
  if ((raw.schemaVersion ?? 1) < CURRENT_DATASET_SCHEMA_VERSION) {
    const watchlistKeys = new Set(raw.watchlist.map((w) => w.key));
    const diaryKeys = new Set(raw.diary.map((d) => d.filmKey));
    const cleanedWatched = raw.watched.filter(
      (f) =>
        !(
          watchlistKeys.has(f.key) &&
          f.watchCount === 0 &&
          f.rating === null &&
          f.liked &&
          !diaryKeys.has(f.key)
        ),
    );
    const migrated: BoxdLensDataset = {
      ...raw,
      schemaVersion: CURRENT_DATASET_SCHEMA_VERSION,
      watched: cleanedWatched,
    };
    saveDataset(migrated);
    return migrated;
  }
  return raw;
}

export function saveDataset(dataset: BoxdLensDataset): StorageSaveResult {
  return safeWrite(STORAGE_KEYS.DATA, dataset);
}

export function loadMetadataCache(): MetadataCache {
  return safeRead<MetadataCache>(STORAGE_KEYS.META_CACHE) ?? {};
}

export function saveMetadataCache(cache: MetadataCache): StorageSaveResult {
  return safeWrite(STORAGE_KEYS.META_CACHE, cache);
}

export function loadSettings(): UserSettings {
  const saved = safeRead<Partial<UserSettings>>(STORAGE_KEYS.SETTINGS);
  return {
    ...DEFAULT_SETTINGS,
    ...(saved ?? {}),
  };
}

export function saveSettings(settings: UserSettings): StorageSaveResult {
  return safeWrite(STORAGE_KEYS.SETTINGS, settings);
}

export function clearLibraryOnly(): void {
  window.localStorage.removeItem(STORAGE_KEYS.DATA);
}

export function clearLibraryAndCache(): void {
  window.localStorage.removeItem(STORAGE_KEYS.DATA);
  window.localStorage.removeItem(STORAGE_KEYS.META_CACHE);
}

export function hasSeenTutorial(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.TUTORIAL_SEEN) === '1';
  } catch {
    return false;
  }
}

export function markTutorialSeen(): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.TUTORIAL_SEEN, '1');
  } catch {
    return;
  }
}

export function detectDefaultLocale(): Locale {
  try {
    const lang =
      typeof navigator !== 'undefined' && typeof navigator.language === 'string'
        ? navigator.language.toLowerCase()
        : '';
    return lang.startsWith('tr') ? 'tr' : 'en';
  } catch {
    return 'en';
  }
}

export function loadLocale(): Locale {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.LOCALE);
    if (saved === 'en' || saved === 'tr') {
      return saved;
    }
  } catch {
    return detectDefaultLocale();
  }
  return detectDefaultLocale();
}

export function saveLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.LOCALE, locale);
  } catch {
    return;
  }
}

export function estimateStorageUsageBytes(): {
  dataBytes: number;
  metaBytes: number;
  settingsBytes: number;
  totalBytes: number;
} {
  const sizeOf = (key: string): number => {
    try {
      const value = window.localStorage.getItem(key);
      return value ? new Blob([value]).size : 0;
    } catch {
      return 0;
    }
  };
  const dataBytes = sizeOf(STORAGE_KEYS.DATA);
  const metaBytes = sizeOf(STORAGE_KEYS.META_CACHE);
  const settingsBytes = sizeOf(STORAGE_KEYS.SETTINGS);
  return {
    dataBytes,
    metaBytes,
    settingsBytes,
    totalBytes: dataBytes + metaBytes + settingsBytes,
  };
}

export function buildBackupPayload(
  dataset: BoxdLensDataset | null,
  metadataCache: MetadataCache,
  settings: UserSettings,
): BackupPayload {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    dataset,
    metadataCache,
    settings,
  };
}

export function downloadJsonBackup(payload: BackupPayload): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = `boxdlens-backup-${dateStamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function parseBackupFile(rawText: string): BackupPayload {
  let parsed: Partial<BackupPayload>;
  try {
    parsed = JSON.parse(rawText) as Partial<BackupPayload>;
  } catch {
    throw new BackupParseError('INVALID_BACKUP_FORMAT');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new BackupParseError('INVALID_BACKUP_FORMAT');
  }
  if (!parsed.dataset && !parsed.metadataCache) {
    throw new BackupParseError('EMPTY_BACKUP_DATA');
  }
  if (parsed.dataset !== undefined && parsed.dataset !== null && !isValidDataset(parsed.dataset)) {
    throw new BackupParseError('INVALID_DATASET');
  }
  if (
    parsed.metadataCache !== undefined &&
    parsed.metadataCache !== null &&
    (typeof parsed.metadataCache !== 'object' || Array.isArray(parsed.metadataCache))
  ) {
    throw new BackupParseError('INVALID_METADATA_CACHE');
  }
  return {
    schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    dataset: parsed.dataset ?? null,
    metadataCache: parsed.metadataCache ?? {},
    settings: {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings ?? {}),
    },
  };
}
