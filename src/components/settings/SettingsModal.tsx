import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Globe,
  KeyRound,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { interpolate, resolveBackupError, resolveTmdbError } from '../../i18n/formatters';
import { useI18n } from '../../i18n/I18nContext';
import {
  detectCredentialType,
  verifyTmdbCredential,
} from '../../services/tmdbEnricher';
import { BackupParseError, estimateStorageUsageBytes } from '../../services/storage';
import { LanguageSwitcher } from '../layout/LanguageSwitcher';
import type {
  BackupErrorCode,
  TmdbErrorCode,
  UserSettings,
  YearFilter,
} from '../../types/letterboxd';

interface SettingsModalProps {
  settings: UserSettings;
  yearFilter: YearFilter;
  isDemo: boolean;
  cachedMetaCount: number;
  onSaveSettings: (next: UserSettings) => void;
  onStartEnrichPeriod: (credentialOverride?: string) => void;
  onStartEnrichAll: (credentialOverride?: string) => void;
  onExportBackup: () => void;
  onImportBackup: (rawText: string) => void;
  onClearLibraryOnly: () => void;
  onClearAll: () => void;
  onClose: () => void;
}

function formatKb(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SettingsModal({
  settings,
  yearFilter,
  isDemo,
  cachedMetaCount,
  onSaveSettings,
  onStartEnrichPeriod,
  onStartEnrichAll,
  onExportBackup,
  onImportBackup,
  onClearLibraryOnly,
  onClearAll,
  onClose,
}: SettingsModalProps) {
  const { t, formatCount } = useI18n();
  const [credential, setCredential] = useState(settings.tmdbCredential);
  const [verifyState, setVerifyState] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [verifyErrorCode, setVerifyErrorCode] = useState<TmdbErrorCode | null>(null);
  const [importErrorCode, setImportErrorCode] = useState<
    BackupErrorCode | 'IMPORT_FAILED' | null
  >(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);
  const verifyAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      verifyAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const usage = estimateStorageUsageBytes();
  const detectedMode = credential.trim() ? detectCredentialType(credential) : null;
  const canStartEnrich =
    credential.trim().length > 0 &&
    (verifyState === 'valid' ||
      (verifyState === 'idle' && credential.trim() === settings.tmdbCredential.trim()));

  const handleSaveKey = async () => {
    const trimmed = credential.trim();
    verifyAbortRef.current?.abort();
    if (!trimmed) {
      onSaveSettings({ ...settings, tmdbCredential: '' });
      setVerifyState('idle');
      setVerifyErrorCode(null);
      return;
    }
    const controller = new AbortController();
    verifyAbortRef.current = controller;
    setVerifyState('checking');
    setVerifyErrorCode(null);
    try {
      const result = await verifyTmdbCredential(trimmed, controller.signal);
      if (!mountedRef.current || controller.signal.aborted) {
        return;
      }
      if (result.ok) {
        onSaveSettings({ ...settings, tmdbCredential: trimmed });
        setVerifyState('valid');
        setVerifyErrorCode(null);
      } else {
        setVerifyState('invalid');
        setVerifyErrorCode(result.errorCode ?? 'UNAUTHORIZED');
      }
    } catch {
      if (!mountedRef.current || controller.signal.aborted) {
        return;
      }
      setVerifyState('invalid');
      setVerifyErrorCode('API_ERROR');
    }
  };

  const handleBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      onImportBackup(text);
      setImportErrorCode(null);
      onClose();
    } catch (err) {
      setImportErrorCode(err instanceof BackupParseError ? err.code : 'IMPORT_FAILED');
    }
    e.target.value = '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.settings.modalTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl max-h-[90dvh] rounded-2xl border border-[#2c3440] bg-[#1f262d] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#2c3440] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#eef2f6]">{t.settings.modalTitle}</h2>
            <p className="text-xs text-[#99aabb]">{t.settings.modalSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.settings.closeAria}
            className="rounded-lg p-1.5 text-[#99aabb] hover:bg-[#283038] hover:text-[#eef2f6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6">
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2c3440] bg-[#14181c] p-3.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#eef2f6]">
                <Globe className="w-4 h-4 text-[#40bcf4]" />
                <span>{t.settings.languageTitle}</span>
              </div>
              <p className="text-xs text-[#99aabb] mt-0.5">{t.settings.languageSubtitle}</p>
            </div>
            <LanguageSwitcher />
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#eef2f6]">
              <KeyRound className="w-4 h-4 text-[#00e054]" />
              <span>{t.settings.tmdbTitle}</span>
            </div>

            <p className="text-xs text-[#99aabb] leading-relaxed">{t.settings.tmdbWhy}</p>

            <div className="rounded-xl border border-[#2c3440] bg-[#14181c] p-3.5 text-xs text-[#99aabb] space-y-1.5">
              <p className="text-[#eef2f6] font-medium">{t.settings.tmdbGuideTitle}</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>
                  {t.settings.tmdbStep1.split(/(\{link\})/).map((part, idx) =>
                    part === '{link}' ? (
                      <a
                        key={idx}
                        href="https://www.themoviedb.org/settings/api"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#40bcf4] underline underline-offset-2 hover:text-[#eef2f6]"
                      >
                        themoviedb.org
                      </a>
                    ) : (
                      part
                    ),
                  )}
                </li>
                <li>{t.settings.tmdbStep2}</li>
                <li>{t.settings.tmdbStep3}</li>
              </ol>
            </div>

            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  value={credential}
                  onChange={(e) => {
                    setCredential(e.target.value);
                    setVerifyState('idle');
                    setVerifyErrorCode(null);
                  }}
                  placeholder={t.settings.tmdbPlaceholder}
                  className="flex-1 rounded-lg border border-[#2c3440] bg-[#14181c] px-3 py-2 text-xs text-[#eef2f6] placeholder:text-[#99aabb] focus:border-[#40bcf4] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveKey}
                  className="rounded-lg bg-[#00e054] hover:bg-[#00c84b] px-4 py-2 text-xs font-semibold text-[#14181c] shrink-0"
                >
                  {t.settings.saveAndVerify}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-[#99aabb]">
                  {detectedMode && (
                    <span>
                      {t.settings.detectedPrefix}{' '}
                      <strong className="text-[#40bcf4]">
                        {detectedMode === 'v4' ? t.settings.v4Token : t.settings.v3Key}
                      </strong>
                    </span>
                  )}
                </div>
                {verifyState === 'checking' && (
                  <span className="text-[#40bcf4]">{t.settings.verifying}</span>
                )}
                {verifyState === 'valid' && (
                  <span className="inline-flex items-center gap-1 text-[#00e054]">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {t.settings.verified}
                  </span>
                )}
                {verifyState === 'invalid' && (
                  <span className="text-red-300">
                    {resolveTmdbError(t, verifyErrorCode ?? 'UNAUTHORIZED')}
                  </span>
                )}
              </div>
            </div>

            {canStartEnrich && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onStartEnrichPeriod(credential.trim());
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#00e054]/40 bg-[#00e054]/15 hover:bg-[#00e054]/25 px-3 py-1.5 text-xs font-semibold text-[#00e054]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {yearFilter === 'all'
                    ? t.settings.enrichWatchedCatalog
                    : interpolate(t.settings.enrichYearFirst, { year: yearFilter })}
                </button>
                {yearFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      onStartEnrichAll(credential.trim());
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-3 py-1.5 text-xs font-medium text-[#eef2f6]"
                  >
                    {t.settings.enrichFullCatalog}
                  </button>
                )}
              </div>
            )}
          </section>

          <section className="pt-4 border-t border-[#2c3440] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#eef2f6]">
                <Database className="w-4 h-4 text-[#40bcf4]" />
                <span>{t.settings.storageTitle}</span>
              </div>
              <span className="text-xs text-[#99aabb] tabular-nums">
                {formatKb(usage.totalBytes)} {t.settings.usedLabel} ·{' '}
                {formatCount(cachedMetaCount, 'cachedFilm')}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isDemo}
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-3.5 py-2 text-xs font-medium text-[#eef2f6] disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5 text-[#00e054]" />
                {t.settings.exportBackup}
              </button>

              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-3.5 py-2 text-xs font-medium text-[#eef2f6]"
              >
                <Upload className="w-3.5 h-3.5 text-[#40bcf4]" />
                {t.settings.importBackup}
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept=".json"
                onChange={handleBackupFile}
                className="hidden"
              />
            </div>

            {isDemo && <p className="text-xs text-[#99aabb]">{t.settings.demoBackupNote}</p>}
            {importErrorCode && (
              <p className="text-xs text-red-300">{resolveBackupError(t, importErrorCode)}</p>
            )}
          </section>

          <section className="pt-4 border-t border-[#2c3440] space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-red-300">
              <Trash2 className="w-4 h-4" />
              <span>{t.settings.clearTitle}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClearLibraryOnly();
                  onClose();
                }}
                className="rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-3.5 py-2 text-xs font-medium text-[#eef2f6]"
              >
                {t.settings.clearLibraryOnly}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  onClose();
                }}
                className="rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 px-3.5 py-2 text-xs font-semibold text-red-200"
              >
                {t.settings.clearLibraryAndCache}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
