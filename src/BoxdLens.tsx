import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Sparkles, Upload, X } from 'lucide-react';
import { filterDatasetByYear } from './analytics/filters';
import { computeHabitMetrics } from './analytics/habitMetrics';
import { computeMetadataMetrics } from './analytics/metadataMetrics';
import { computeOverviewMetrics } from './analytics/overviewMetrics';
import { HabitsTab } from './components/habits/HabitsTab';
import { TopHeader } from './components/layout/TopHeader';
import { LibraryTab } from './components/library/LibraryTab';
import { MetadataTab } from './components/metadata/MetadataTab';
import { LandingScreen } from './components/onboarding/LandingScreen';
import { ProductTour, type TourMode } from './components/onboarding/ProductTour';
import { OverviewTab } from './components/overview/OverviewTab';
import { SettingsModal } from './components/settings/SettingsModal';
import { UploadModal } from './components/settings/UploadModal';
import { ShareCardModal } from './components/share/ShareCardModal';
import { resolveIngestionError, resolveStorageError } from './i18n/formatters';
import { useI18n } from './i18n/I18nContext';
import { createDemoData } from './services/demoData';
import { IngestionError, ingestLetterboxdFiles } from './services/ingestion';
import {
  buildBackupPayload,
  clearLibraryAndCache,
  clearLibraryOnly,
  downloadJsonBackup,
  hasSeenTutorial,
  loadDataset,
  loadMetadataCache,
  loadSettings,
  markTutorialSeen,
  parseBackupFile,
  saveDataset,
  saveMetadataCache,
  saveSettings,
} from './services/storage';
import { isFilmPendingEnrichment, TmdbEnrichmentQueue } from './services/tmdbEnricher';
import type {
  BoxdLensDataset,
  DashboardTab,
  EnrichmentProgress,
  IngestionErrorCode,
  MetadataCache,
  StorageErrorCode,
  UserSettings,
  WatchedFilm,
  YearFilter,
} from './types/letterboxd';

const INITIAL_PROGRESS: EnrichmentProgress = {
  status: 'idle',
  total: 0,
  completed: 0,
  succeeded: 0,
  failed: 0,
  currentTitle: '',
  errorCode: null,
};

function stripDemoMetadata(cache: MetadataCache): MetadataCache {
  const cleaned: MetadataCache = {};
  for (const [key, value] of Object.entries(cache)) {
    if (value && value.source !== 'demo') {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export function BoxdLens() {
  const { t, formatCount } = useI18n();
  const [dataset, setDataset] = useState<BoxdLensDataset | null>(() => loadDataset());
  const [metadataCache, setMetadataCache] = useState<MetadataCache>(() =>
    stripDemoMetadata(loadMetadataCache()),
  );
  const [demoMetadata, setDemoMetadata] = useState<MetadataCache>({});
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());

  const [yearFilter, setYearFilter] = useState<YearFilter>('all');
  const [activeView, setActiveView] = useState<'landing' | 'dashboard'>(() =>
    loadDataset() ? 'dashboard' : 'landing',
  );
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [isIngesting, setIsIngesting] = useState(false);
  const [ingestErrorCode, setIngestErrorCode] = useState<IngestionErrorCode | null>(null);
  const [storageWarningCode, setStorageWarningCode] = useState<StorageErrorCode | null>(null);
  const [demoBannerDismissed, setDemoBannerDismissed] = useState(false);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [tourMode, setTourMode] = useState<TourMode | null>(() => {
    if (hasSeenTutorial()) {
      return null;
    }
    return loadDataset() ? 'dashboard' : 'landing';
  });
  const [enrichmentProgress, setEnrichmentProgress] = useState<EnrichmentProgress>(INITIAL_PROGRESS);

  const queueRef = useRef<TmdbEnrichmentQueue | null>(null);
  const metaCacheRef = useRef<MetadataCache>(metadataCache);
  const unsavedMetaCountRef = useRef(0);

  useEffect(() => {
    metaCacheRef.current = metadataCache;
  }, [metadataCache]);

  const flushMetadataCache = useCallback(() => {
    if (unsavedMetaCountRef.current === 0) {
      return { ok: true, quotaExceeded: false, errorCode: null };
    }
    const cleaned = stripDemoMetadata(metaCacheRef.current);
    unsavedMetaCountRef.current = 0;
    const res = saveMetadataCache(cleaned);
    if (!res.ok) {
      setStorageWarningCode(res.quotaExceeded ? 'QUOTA_EXCEEDED' : 'SAVE_ERROR');
      if (res.quotaExceeded) {
        queueRef.current?.cancel();
      }
    }
    return res;
  }, []);

  useEffect(() => {
    const handleBeforeUnload = () => {
      if (unsavedMetaCountRef.current > 0) {
        saveMetadataCache(stripDemoMetadata(metaCacheRef.current));
        unsavedMetaCountRef.current = 0;
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      queueRef.current?.cancel();
      if (unsavedMetaCountRef.current > 0) {
        saveMetadataCache(stripDemoMetadata(metaCacheRef.current));
        unsavedMetaCountRef.current = 0;
      }
    };
  }, []);

  const persistDataset = useCallback((next: BoxdLensDataset) => {
    setDataset(next);
    const res = saveDataset(next);
    if (!res.ok) {
      setStorageWarningCode(res.quotaExceeded ? 'QUOTA_EXCEEDED' : 'SAVE_ERROR');
    }
  }, []);

  const persistMetadata = useCallback((next: MetadataCache) => {
    const cleaned = stripDemoMetadata(next);
    setMetadataCache(cleaned);
    metaCacheRef.current = cleaned;
    const res = saveMetadataCache(cleaned);
    if (!res.ok) {
      setStorageWarningCode(res.quotaExceeded ? 'QUOTA_EXCEEDED' : 'SAVE_ERROR');
    }
  }, []);

  const handleSaveSettings = useCallback((next: UserSettings) => {
    setSettings(next);
    const res = saveSettings(next);
    if (!res.ok) {
      setStorageWarningCode(res.quotaExceeded ? 'QUOTA_EXCEEDED' : 'SAVE_ERROR');
    }
  }, []);

  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      queueRef.current?.cancel();
      setEnrichmentProgress(INITIAL_PROGRESS);
      setIsIngesting(true);
      setIngestErrorCode(null);
      try {
        const result = await ingestLetterboxdFiles(files);
        setDemoMetadata({});
        persistDataset(result.dataset);
        const baseCache = stripDemoMetadata(metaCacheRef.current);
        if (Object.keys(result.embeddedMetadata).length > 0) {
          persistMetadata({ ...baseCache, ...result.embeddedMetadata });
        } else {
          setMetadataCache(baseCache);
          metaCacheRef.current = baseCache;
        }
        setYearFilter('all');
        setDemoBannerDismissed(false);
        setShowUploadModal(false);
        setActiveView('dashboard');
      } catch (err) {
        setIngestErrorCode(err instanceof IngestionError ? err.code : 'PARSE_ERROR');
      } finally {
        setIsIngesting(false);
      }
    },
    [persistDataset, persistMetadata],
  );

  const handleTryDemo = useCallback(() => {
    queueRef.current?.cancel();
    setEnrichmentProgress(INITIAL_PROGRESS);
    const demo = createDemoData();
    setDataset(demo.dataset);
    setDemoMetadata(demo.metadataCache);
    setYearFilter('all');
    setDemoBannerDismissed(false);
    setIngestErrorCode(null);
    setActiveView('dashboard');
  }, []);

  const activeMetadataCache = dataset?.isDemo ? demoMetadata : metadataCache;

  const filtered = useMemo(() => {
    if (!dataset) {
      return null;
    }
    return filterDatasetByYear(dataset, yearFilter);
  }, [dataset, yearFilter]);

  const overviewMetrics = useMemo(() => {
    if (!filtered || !dataset) {
      return null;
    }
    return computeOverviewMetrics(filtered, dataset.watchlist.length, activeMetadataCache);
  }, [filtered, dataset, activeMetadataCache]);

  const habitMetrics = useMemo(() => {
    if (!filtered) {
      return null;
    }
    return computeHabitMetrics(filtered);
  }, [filtered]);

  const metadataMetrics = useMemo(() => {
    if (!filtered) {
      return null;
    }
    return computeMetadataMetrics(filtered.activeFilms, activeMetadataCache);
  }, [filtered, activeMetadataCache]);

  const { pendingEnrichmentCount, unmatchedCount } = useMemo(() => {
    if (!filtered) {
      return { pendingEnrichmentCount: 0, unmatchedCount: 0 };
    }
    let pending = 0;
    let unmatched = 0;
    for (const film of filtered.activeFilms) {
      const cached = activeMetadataCache[film.key];
      if (cached?.notFound) {
        unmatched += 1;
      } else if (isFilmPendingEnrichment(film, activeMetadataCache)) {
        pending += 1;
      }
    }
    return { pendingEnrichmentCount: pending, unmatchedCount: unmatched };
  }, [filtered, activeMetadataCache]);

  const runEnrichment = useCallback(
    async (targetFilms: WatchedFilm[], credentialOverride?: string) => {
      const cred = (credentialOverride ?? settings.tmdbCredential).trim();
      if (!cred) {
        setShowSettingsModal(true);
        return;
      }
      queueRef.current?.cancel();
      flushMetadataCache();
      const queue = new TmdbEnrichmentQueue();
      queueRef.current = queue;

      await queue.run(
        targetFilms,
        metaCacheRef.current,
        cred,
        (progress) => setEnrichmentProgress(progress),
        (key, meta) => {
          const updated = stripDemoMetadata({ ...metaCacheRef.current, [key]: meta });
          metaCacheRef.current = updated;
          setMetadataCache(updated);
          unsavedMetaCountRef.current += 1;
          if (unsavedMetaCountRef.current >= 10) {
            flushMetadataCache();
          }
        },
      );
      flushMetadataCache();
    },
    [settings.tmdbCredential, flushMetadataCache],
  );

  const handleRetryUnmatched = useCallback(async () => {
    if (!filtered || dataset?.isDemo) {
      return;
    }
    const unmatchedFilms = filtered.activeFilms.filter(
      (film) => metaCacheRef.current[film.key]?.notFound,
    );
    if (unmatchedFilms.length === 0) {
      return;
    }
    const nextCache: MetadataCache = { ...metaCacheRef.current };
    for (const film of unmatchedFilms) {
      delete nextCache[film.key];
    }
    persistMetadata(nextCache);
    await runEnrichment(unmatchedFilms);
  }, [filtered, dataset?.isDemo, persistMetadata, runEnrichment]);

  const handleExportBackup = useCallback(() => {
    if (dataset?.isDemo) {
      return;
    }
    flushMetadataCache();
    const payload = buildBackupPayload(dataset, metadataCache, settings);
    downloadJsonBackup(payload);
  }, [dataset, metadataCache, settings, flushMetadataCache]);

  const handleImportBackup = useCallback(
    (rawText: string) => {
      queueRef.current?.cancel();
      setEnrichmentProgress(INITIAL_PROGRESS);
      const parsed = parseBackupFile(rawText);
      setDemoMetadata({});
      if (parsed.dataset) {
        persistDataset(parsed.dataset);
        setActiveView('dashboard');
      }
      if (parsed.metadataCache) {
        persistMetadata(stripDemoMetadata(parsed.metadataCache));
      }
      handleSaveSettings(parsed.settings);
      setYearFilter('all');
    },
    [persistDataset, persistMetadata, handleSaveSettings],
  );

  const handleClearLibraryOnly = useCallback(() => {
    queueRef.current?.cancel();
    clearLibraryOnly();
    setDataset(null);
    setDemoMetadata({});
    setYearFilter('all');
    setActiveView('landing');
    setEnrichmentProgress(INITIAL_PROGRESS);
  }, []);

  const handleClearAll = useCallback(() => {
    queueRef.current?.cancel();
    clearLibraryAndCache();
    setDataset(null);
    setDemoMetadata({});
    setMetadataCache({});
    metaCacheRef.current = {};
    setYearFilter('all');
    setActiveView('landing');
    setEnrichmentProgress(INITIAL_PROGRESS);
  }, []);

  const handleCloseTour = useCallback(() => {
    markTutorialSeen();
    setTourMode(null);
  }, []);

  const handleExploreDemoAndTour = useCallback(() => {
    markTutorialSeen();
    handleTryDemo();
    setActiveTab('overview');
    setTourMode('dashboard');
  }, [handleTryDemo]);

  const handleTourStepChange = useCallback((target: string) => {
    if (target === 'dash-heatmap') {
      setActiveTab('overview');
    }
  }, []);

  const ingestErrorMessage = ingestErrorCode ? resolveIngestionError(t, ingestErrorCode) : null;
  const storageWarningMessage = storageWarningCode
    ? resolveStorageError(t, storageWarningCode)
    : null;

  if (
    activeView === 'landing' ||
    !dataset ||
    !filtered ||
    !overviewMetrics ||
    !habitMetrics ||
    !metadataMetrics
  ) {
    return (
      <>
        <LandingScreen
          onFilesSelected={(files) => {
            markTutorialSeen();
            setTourMode(null);
            handleFilesSelected(files);
          }}
          onTryDemo={() => {
            markTutorialSeen();
            setTourMode(null);
            handleTryDemo();
          }}
          onOpenGuide={() => setTourMode('landing')}
          hasLoadedDataset={Boolean(dataset)}
          isDemoDataset={Boolean(dataset?.isDemo)}
          onReturnToDashboard={dataset ? () => setActiveView('dashboard') : undefined}
          isIngesting={isIngesting}
          errorMessage={ingestErrorMessage}
        />
        {tourMode === 'landing' && (
          <ProductTour
            mode="landing"
            onClose={handleCloseTour}
            onExploreDemoAndTour={handleExploreDemoAndTour}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#14181c] text-[#eef2f6] flex flex-col">
      <TopHeader
        dataset={dataset}
        yearFilter={yearFilter}
        onYearChange={setYearFilter}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenUpload={() => {
          setIngestErrorCode(null);
          setShowUploadModal(true);
        }}
        onOpenShare={() => setShowShareModal(true)}
        onOpenSettings={() => setShowSettingsModal(true)}
        onOpenGuide={() => setTourMode('dashboard')}
        onGoHome={() => {
          setTourMode(null);
          setActiveView('landing');
        }}
      />

      {dataset.isDemo && !demoBannerDismissed && (
        <div className="border-b border-[#ff8000]/30 bg-[#ff8000]/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#eef2f6]">
              <Sparkles className="w-3.5 h-3.5 text-[#ff8000] shrink-0" />
              <span>
                <strong>{t.demoBanner.label}</strong> {t.demoBanner.exploringBefore}
                {formatCount(dataset.watched.length, 'film')}
                {t.demoBanner.exploringAfter}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowUploadModal(true)}
                className="inline-flex items-center gap-1 rounded-md bg-[#00e054] px-2.5 py-1 font-semibold text-[#14181c]"
              >
                <Upload className="w-3 h-3" />
                {t.demoBanner.uploadExport}
              </button>
              <button
                type="button"
                onClick={() => setDemoBannerDismissed(true)}
                aria-label={t.demoBanner.dismissAria}
                className="p-1 text-[#99aabb] hover:text-[#eef2f6]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {storageWarningMessage && (
        <div className="border-b border-amber-500/40 bg-amber-500/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{storageWarningMessage}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="rounded border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 font-semibold text-amber-100"
              >
                {t.storageBanner.exportBackup}
              </button>
              <button
                type="button"
                onClick={() => setStorageWarningCode(null)}
                aria-label={t.storageBanner.dismissAria}
                className="p-1 text-amber-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'overview' && (
          <OverviewTab metrics={overviewMetrics} yearFilter={yearFilter} />
        )}
        {activeTab === 'habits' && <HabitsTab metrics={habitMetrics} yearFilter={yearFilter} />}
        {activeTab === 'metadata' && (
          <MetadataTab
            metrics={metadataMetrics}
            metadataCache={activeMetadataCache}
            yearFilter={yearFilter}
            hasCredential={settings.tmdbCredential.trim().length > 0}
            pendingEnrichmentCount={pendingEnrichmentCount}
            unmatchedCount={unmatchedCount}
            defaultMinDirectorFilms={settings.defaultMinDirectorFilms}
            enrichmentProgress={enrichmentProgress}
            onOpenTmdbSetup={() => setShowSettingsModal(true)}
            onStartEnrichPeriod={() => runEnrichment(filtered.activeFilms)}
            onStartEnrichAll={() => runEnrichment(dataset.watched)}
            onRetryUnmatched={handleRetryUnmatched}
            onPauseEnrich={() => {
              queueRef.current?.pause();
              flushMetadataCache();
              setEnrichmentProgress((p) => ({ ...p, status: 'paused' }));
            }}
            onResumeEnrich={() => {
              queueRef.current?.resume();
              setEnrichmentProgress((p) => ({ ...p, status: 'running' }));
            }}
            onCancelEnrich={() => {
              queueRef.current?.cancel();
              flushMetadataCache();
            }}
          />
        )}
        {activeTab === 'library' && (
          <LibraryTab
            watched={filtered.activeFilms}
            watchlist={dataset.watchlist}
            reviews={filtered.reviews}
            lists={dataset.lists}
            metadataCache={activeMetadataCache}
          />
        )}
      </main>

      {showUploadModal && (
        <UploadModal
          onFilesSelected={handleFilesSelected}
          isIngesting={isIngesting}
          errorMessage={ingestErrorMessage}
          onClose={() => setShowUploadModal(false)}
        />
      )}

      {showShareModal && (
        <ShareCardModal
          username={dataset.profile.username}
          yearFilter={yearFilter}
          overview={overviewMetrics}
          habits={habitMetrics}
          metadata={metadataMetrics}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {showSettingsModal && (
        <SettingsModal
          settings={settings}
          yearFilter={yearFilter}
          isDemo={Boolean(dataset.isDemo)}
          cachedMetaCount={
            Object.values(metadataCache).filter((m) => !m.notFound && m.source !== 'demo').length
          }
          onSaveSettings={handleSaveSettings}
          onStartEnrichPeriod={(cred) => runEnrichment(filtered.activeFilms, cred)}
          onStartEnrichAll={(cred) => runEnrichment(dataset.watched, cred)}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          onClearLibraryOnly={handleClearLibraryOnly}
          onClearAll={handleClearAll}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {tourMode === 'dashboard' && (
        <ProductTour
          mode="dashboard"
          onClose={handleCloseTour}
          onStepChange={handleTourStepChange}
        />
      )}
    </div>
  );
}
