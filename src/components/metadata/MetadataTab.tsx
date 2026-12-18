import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Clock,
  Globe2,
  KeyRound,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Users,
} from 'lucide-react';
import { interpolate, resolveTmdbError } from '../../i18n/formatters';
import { useI18n } from '../../i18n/I18nContext';
import { WorldCinemaMap } from './WorldCinemaMap';
import {
  getHighestRatedDirectors,
  type MetadataMetrics,
} from '../../analytics/metadataMetrics';
import type { EnrichmentProgress, MetadataCache, YearFilter } from '../../types/letterboxd';

interface MetadataTabProps {
  metrics: MetadataMetrics;
  metadataCache: MetadataCache;
  yearFilter: YearFilter;
  hasCredential: boolean;
  pendingEnrichmentCount: number;
  unmatchedCount: number;
  defaultMinDirectorFilms: number;
  enrichmentProgress: EnrichmentProgress;
  onOpenTmdbSetup: () => void;
  onStartEnrichPeriod: () => void;
  onStartEnrichAll: () => void;
  onRetryUnmatched: () => void;
  onPauseEnrich: () => void;
  onResumeEnrich: () => void;
  onCancelEnrich: () => void;
}

const TOOLTIP_STYLE = {
  backgroundColor: '#14181c',
  border: '1px solid #2c3440',
  borderRadius: '8px',
  color: '#eef2f6',
  fontSize: '12px',
};

export function MetadataTab({
  metrics,
  metadataCache,
  yearFilter,
  hasCredential,
  pendingEnrichmentCount,
  unmatchedCount,
  defaultMinDirectorFilms,
  enrichmentProgress,
  onOpenTmdbSetup,
  onStartEnrichPeriod,
  onStartEnrichAll,
  onRetryUnmatched,
  onPauseEnrich,
  onResumeEnrich,
  onCancelEnrich,
}: MetadataTabProps) {
  const { t, formatCount, formatCountryName, formatGenreName } = useI18n();
  const [minFilms, setMinFilms] = useState<number>(defaultMinDirectorFilms);
  const [selectedCountryId, setSelectedCountryId] = useState<string | null>(null);

  useEffect(() => {
    setMinFilms(defaultMinDirectorFilms);
  }, [defaultMinDirectorFilms]);

  useEffect(() => {
    if (selectedCountryId && !metrics.countriesByNumericId[selectedCountryId]) {
      setSelectedCountryId(null);
    }
  }, [selectedCountryId, metrics.countriesByNumericId]);

  const highestRatedDirectors = useMemo(
    () => getHighestRatedDirectors(metrics.allDirectors, minFilms),
    [metrics.allDirectors, minFilms],
  );

  const localizedGenres = useMemo(
    () =>
      metrics.genres.slice(0, 12).map((g) => ({
        ...g,
        genre: formatGenreName(g.genre),
      })),
    [metrics.genres, formatGenreName],
  );

  const formatDuration = (minutes: number): string => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h > 0
      ? `${h}${t.common.hoursShort} ${m}${t.common.minutesShort}`
      : `${m}${t.common.minutesShort}`;
  };

  const isRunning = enrichmentProgress.status === 'running' || enrichmentProgress.status === 'paused';
  const progressPct =
    enrichmentProgress.total > 0
      ? Math.round((enrichmentProgress.completed / enrichmentProgress.total) * 100)
      : 0;

  if (metrics.enrichedCount === 0 && !isRunning) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-[#2c3440] bg-[#1f262d] p-6 sm:p-8 text-center">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#14181c] border border-[#2c3440] flex items-center justify-center mb-4">
          <Globe2 className="w-7 h-7 text-[#40bcf4]" />
        </div>
        <h2 className="text-xl font-bold text-[#eef2f6]">{t.metadata.unlockTitle}</h2>
        <p className="mt-2.5 text-sm text-[#99aabb] max-w-xl mx-auto leading-relaxed">
          {t.metadata.unlockBody}
        </p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left text-xs">
          <div className="rounded-xl border border-[#2c3440] bg-[#14181c] p-3.5">
            <div className="font-semibold text-[#00e054]">{t.metadata.cardMapTitle}</div>
            <p className="mt-1 text-[#99aabb]">{t.metadata.cardMapBody}</p>
          </div>
          <div className="rounded-xl border border-[#2c3440] bg-[#14181c] p-3.5">
            <div className="font-semibold text-[#ff8000]">{t.metadata.cardDirectorsTitle}</div>
            <p className="mt-1 text-[#99aabb]">{t.metadata.cardDirectorsBody}</p>
          </div>
          <div className="rounded-xl border border-[#2c3440] bg-[#14181c] p-3.5">
            <div className="font-semibold text-[#40bcf4]">{t.metadata.cardGenresTitle}</div>
            <p className="mt-1 text-[#99aabb]">{t.metadata.cardGenresBody}</p>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {hasCredential ? (
            <>
              <button
                type="button"
                onClick={onStartEnrichPeriod}
                className="inline-flex items-center gap-2 rounded-lg bg-[#00e054] hover:bg-[#00c84b] px-5 py-2.5 text-sm font-semibold text-[#14181c]"
              >
                <Sparkles className="w-4 h-4" />
                {yearFilter === 'all'
                  ? t.metadata.enrichCatalogNow
                  : interpolate(t.metadata.enrichYearFirst, { year: yearFilter })}
              </button>
              {yearFilter !== 'all' && (
                <button
                  type="button"
                  onClick={onStartEnrichAll}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-4 py-2.5 text-sm font-medium text-[#eef2f6]"
                >
                  {t.metadata.enrichEntireCatalog}
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenTmdbSetup}
              className="inline-flex items-center gap-2 rounded-lg bg-[#00e054] hover:bg-[#00c84b] px-5 py-2.5 text-sm font-semibold text-[#14181c]"
            >
              <KeyRound className="w-4 h-4" />
              {t.metadata.connectTmdbKey}
            </button>
          )}
        </div>
      </div>
    );
  }

  const maxCountryCount = metrics.countries[0]?.count ?? 1;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#eef2f6]">
            <span>{t.metadata.coverageTitle}</span>
            <span className="rounded bg-[#00e054]/15 px-2 py-0.5 text-xs font-semibold text-[#00e054] tabular-nums">
              {metrics.enrichedCount} / {metrics.totalCount} ({metrics.coveragePct.toFixed(0)}%)
            </span>
          </div>
          {isRunning ? (
            <div className="mt-2 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#99aabb] tabular-nums">
                <span className="truncate">
                  {enrichmentProgress.status === 'paused'
                    ? t.metadata.pausedPrefix
                    : t.metadata.fetchingPrefix}
                  <strong className="text-[#eef2f6]">{enrichmentProgress.currentTitle || '...'}</strong>
                </span>
                <span>
                  {enrichmentProgress.completed} / {enrichmentProgress.total} ({progressPct}%)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#14181c] overflow-hidden border border-[#2c3440]">
                <div
                  style={{ width: `${progressPct}%` }}
                  className="h-full bg-[#00e054] transition-all"
                />
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#99aabb] mt-1">{t.metadata.cachedNote}</p>
          )}
          {enrichmentProgress.errorCode && (
            <p className="text-xs text-red-300 mt-1">
              {resolveTmdbError(t, enrichmentProgress.errorCode)}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isRunning ? (
            <>
              {enrichmentProgress.status === 'running' ? (
                <button
                  type="button"
                  onClick={onPauseEnrich}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-3 py-1.5 text-xs font-medium text-[#eef2f6]"
                >
                  <Pause className="w-3.5 h-3.5 text-[#ff8000]" />
                  {t.metadata.pause}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onResumeEnrich}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00e054] px-3 py-1.5 text-xs font-semibold text-[#14181c]"
                >
                  <Play className="w-3.5 h-3.5" />
                  {t.metadata.resume}
                </button>
              )}
              <button
                type="button"
                onClick={onCancelEnrich}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 px-3 py-1.5 text-xs font-medium text-red-200"
              >
                <Square className="w-3.5 h-3.5" />
                {t.metadata.cancel}
              </button>
            </>
          ) : (
            <>
              {pendingEnrichmentCount > 0 && (
                <button
                  type="button"
                  onClick={hasCredential ? onStartEnrichPeriod : onOpenTmdbSetup}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00e054] hover:bg-[#00c84b] px-3 py-1.5 text-xs font-semibold text-[#14181c]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {yearFilter === 'all'
                    ? t.metadata.enrichMissing
                    : interpolate(t.metadata.enrichYearMissing, { year: yearFilter })}
                </button>
              )}
              {pendingEnrichmentCount === 0 && unmatchedCount > 0 && hasCredential && (
                <button
                  type="button"
                  onClick={onRetryUnmatched}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#ff8000]/40 bg-[#ff8000]/10 hover:bg-[#ff8000]/20 px-3 py-1.5 text-xs font-medium text-[#ff8000]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {interpolate(t.metadata.retryUnmatched, { count: unmatchedCount })}
                </button>
              )}
              <button
                type="button"
                onClick={onOpenTmdbSetup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-3 py-1.5 text-xs font-medium text-[#eef2f6]"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#40bcf4]" />
                {t.metadata.tmdbSettings}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <WorldCinemaMap
            countriesByNumericId={metrics.countriesByNumericId}
            filmsByNumericId={metrics.filmsByNumericId}
            metadataCache={metadataCache}
            selectedNumericId={selectedCountryId}
            onSelectCountry={setSelectedCountryId}
          />
        </div>

        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5 flex flex-col">
          <h3 className="text-sm font-semibold text-[#eef2f6] mb-3">{t.metadata.topCountries}</h3>
          <div className="space-y-2 flex-1 overflow-y-auto max-h-[380px] pr-1">
            {metrics.countries.slice(0, 15).map((country) => {
              const isSelected = Boolean(
                country.numericId && selectedCountryId === country.numericId,
              );
              return (
                <button
                  key={country.iso}
                  type="button"
                  disabled={!country.numericId}
                  onClick={() => {
                    if (!country.numericId) {
                      return;
                    }
                    setSelectedCountryId((prev) =>
                      prev === country.numericId ? null : country.numericId,
                    );
                  }}
                  className={`w-full text-left space-y-1 rounded-lg px-2 py-1.5 transition-colors ${
                    isSelected
                      ? 'bg-[#14181c] ring-1 ring-[#ff8000]/70'
                      : 'hover:bg-[#283038]/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#eef2f6] font-medium truncate">
                      {formatCountryName(country.iso, country.name)}
                    </span>
                    <span className="text-[#99aabb] tabular-nums shrink-0 ml-2">
                      <strong className="text-[#eef2f6]">{country.count}</strong>
                      {country.avgRating !== null ? ` · ${country.avgRating.toFixed(2)}★` : ''}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#14181c] overflow-hidden">
                    <div
                      style={{ width: `${(country.count / maxCountryCount) * 100}%` }}
                      className="h-full bg-[#00e054] rounded-full"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#eef2f6]">
              {t.metadata.mostWatchedDirectors}
            </h3>
            <Users className="w-4 h-4 text-[#00e054]" />
          </div>
          <div className="space-y-2">
            {metrics.mostWatchedDirectors.map((dir, idx) => (
              <div
                key={dir.name}
                className="flex items-center justify-between rounded-lg border border-[#2c3440] bg-[#14181c] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 text-[#99aabb] tabular-nums">{idx + 1}.</span>
                  <span className="font-medium text-[#eef2f6] truncate">{dir.name}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <span className="text-[#00e054] font-semibold">
                    {formatCount(dir.count, 'film')}
                  </span>
                  <span className="text-[#ff8000] w-12 text-right">
                    {dir.avgRating !== null ? `${dir.avgRating.toFixed(2)} ★` : '—'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-semibold text-[#eef2f6]">
              {t.metadata.highestRatedDirectors}
            </h3>
            <div className="inline-flex items-center gap-1 rounded-lg border border-[#2c3440] bg-[#14181c] p-0.5 text-[11px]">
              {[2, 3, 5].map((threshold) => (
                <button
                  key={threshold}
                  type="button"
                  onClick={() => setMinFilms(threshold)}
                  className={`px-2 py-0.5 rounded font-medium tabular-nums transition-colors ${
                    minFilms === threshold
                      ? 'bg-[#283038] text-[#eef2f6]'
                      : 'text-[#99aabb] hover:text-[#eef2f6]'
                  }`}
                >
                  {t.metadata.minFilmsPrefix}
                  {formatCount(threshold, 'film')}
                </button>
              ))}
            </div>
          </div>
          {highestRatedDirectors.length === 0 ? (
            <div className="rounded-lg border border-[#2c3440] bg-[#14181c] p-6 text-center text-xs text-[#99aabb]">
              {interpolate(t.metadata.noDirectorsMatch, { min: minFilms })}
            </div>
          ) : (
            <div className="space-y-2">
              {highestRatedDirectors.map((dir, idx) => (
                <div
                  key={dir.name}
                  className="flex items-center justify-between rounded-lg border border-[#2c3440] bg-[#14181c] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 text-[#99aabb] tabular-nums">{idx + 1}.</span>
                    <span className="font-medium text-[#eef2f6] truncate">{dir.name}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className="text-[#99aabb]">{formatCount(dir.count, 'film')}</span>
                    <span className="rounded bg-[#ff8000]/15 px-2 py-0.5 font-semibold text-[#ff8000]">
                      {dir.avgRating?.toFixed(2)} ★
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
          <h3 className="text-sm font-semibold text-[#eef2f6] mb-4">
            {t.metadata.genreDistribution}
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={localizedGenres} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2c3440" horizontal={false} />
                <XAxis type="number" stroke="#99aabb" fontSize={11} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="genre"
                  stroke="#eef2f6"
                  fontSize={11}
                  width={95}
                  tickLine={false}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" name={t.habits.films} fill="#40bcf4" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#eef2f6]">{t.metadata.runtimeInsights}</h3>
            <Clock className="w-4 h-4 text-[#40bcf4]" />
          </div>

          <div className="rounded-lg border border-[#2c3440] bg-[#14181c] p-3.5">
            <div className="text-xs text-[#99aabb]">{t.metadata.uniqueCatalogRuntime}</div>
            <div className="mt-1 text-xl font-bold text-[#eef2f6] tabular-nums">
              {formatCount(Math.round(metrics.totalMinutes / 60), 'hour')}
            </div>
            <div className="text-[11px] text-[#99aabb] tabular-nums">
              {formatCount(metrics.totalMinutes, 'minute')} {t.metadata.acrossUniqueFilmsSuffix}
            </div>
          </div>

          <div className="rounded-lg border border-[#2c3440] bg-[#14181c] p-3.5">
            <div className="text-xs text-[#99aabb]">{t.metadata.averageFilmLength}</div>
            <div className="mt-1 text-xl font-bold text-[#00e054] tabular-nums">
              {metrics.averageMinutes !== null
                ? `${metrics.averageMinutes} ${t.common.minutesShort}`
                : '—'}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-[#2c3440] bg-[#14181c] p-3">
              <div className="text-[11px] text-[#99aabb]">{t.metadata.shortest}</div>
              <div className="mt-1 text-xs font-semibold text-[#eef2f6] truncate">
                {metrics.shortestFilm ? metrics.shortestFilm.title : '—'}
              </div>
              <div className="text-[11px] text-[#40bcf4] tabular-nums">
                {metrics.shortestFilm ? formatDuration(metrics.shortestFilm.runtime) : ''}
              </div>
            </div>
            <div className="rounded-lg border border-[#2c3440] bg-[#14181c] p-3">
              <div className="text-[11px] text-[#99aabb]">{t.metadata.longest}</div>
              <div className="mt-1 text-xs font-semibold text-[#eef2f6] truncate">
                {metrics.longestFilm ? metrics.longestFilm.title : '—'}
              </div>
              <div className="text-[11px] text-[#ff8000] tabular-nums">
                {metrics.longestFilm ? formatDuration(metrics.longestFilm.runtime) : ''}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
