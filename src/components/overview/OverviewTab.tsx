import {
  Bookmark,
  CalendarDays,
  Clock,
  Film,
  Flame,
  Heart,
  Repeat,
  Sparkles,
  Star,
} from 'lucide-react';
import { interpolate } from '../../i18n/formatters';
import { useI18n } from '../../i18n/I18nContext';
import { ActivityHeatmap } from './ActivityHeatmap';
import type { OverviewMetrics } from '../../analytics/overviewMetrics';
import type { YearFilter } from '../../types/letterboxd';

interface OverviewTabProps {
  metrics: OverviewMetrics;
  yearFilter: YearFilter;
}

export function OverviewTab({ metrics, yearFilter }: OverviewTabProps) {
  const {
    locale,
    t,
    formatCount,
    formatMonthYear,
    formatDecade,
    formatCompactDateRange,
  } = useI18n();
  const periodLabel = yearFilter === 'all' ? t.common.allTime : String(yearFilter);
  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';

  const formatHours = (minutes: number): string => {
    const hours = Math.round(minutes / 60);
    if (hours < 24) {
      return `${hours}${t.common.hoursShort}`;
    }
    const days = (hours / 24).toFixed(1);
    return `${hours.toLocaleString(numLocale)}${t.common.hoursShort} (${days}${t.common.daysShort})`;
  };

  let streakRangeDisplay = t.overview.noStreakYet;
  if (metrics.longestStreakRange) {
    const parts = metrics.longestStreakRange.split(' to ');
    if (parts.length === 2) {
      streakRangeDisplay = formatCompactDateRange(parts[0], parts[1]);
    } else {
      streakRangeDisplay = formatCompactDateRange(parts[0], parts[0]);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-3.5">
        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1.5 text-xs text-[#99aabb]">
            <span className="leading-snug">{t.overview.totalWatchedCatalog}</span>
            <Film className="w-4 h-4 text-[#00e054] shrink-0" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#eef2f6] tabular-nums">
            {metrics.totalWatchedCatalog.toLocaleString(numLocale)}
          </div>
          <div className="mt-1 text-[11px] text-[#99aabb] leading-snug">
            {t.overview.lifetimeUniqueWatched}
          </div>
        </div>

        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1.5 text-xs text-[#99aabb]">
            <span className="leading-snug">{t.overview.diaryLogs}</span>
            <CalendarDays className="w-4 h-4 text-[#40bcf4] shrink-0" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#eef2f6] tabular-nums">
            {metrics.diaryLogsCount.toLocaleString(numLocale)}
          </div>
          <div className="mt-1 text-[11px] text-[#99aabb] tabular-nums leading-snug">
            {interpolate(t.overview.diarySublabel, {
              count: metrics.uniqueDiaryFilmsCount.toLocaleString(numLocale),
              period: periodLabel,
            })}
          </div>
        </div>

        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1.5 text-xs text-[#99aabb]">
            <span className="leading-snug">{t.overview.averageRating}</span>
            <Star className="w-4 h-4 text-[#ff8000] shrink-0" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#eef2f6] tabular-nums">
            {metrics.averageRating !== null ? `${metrics.averageRating.toFixed(2)} ★` : '—'}
          </div>
          <div className="mt-1 text-[11px] text-[#99aabb] tabular-nums leading-snug">
            {t.overview.acrossPrefix} {formatCount(metrics.ratedCount, 'ratedEntry')}
          </div>
        </div>

        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1.5 text-xs text-[#99aabb]">
            <span className="leading-snug">{t.overview.likedFilms}</span>
            <Heart className="w-4 h-4 text-[#ff8000] shrink-0" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#eef2f6] tabular-nums">
            {metrics.likedCount.toLocaleString(numLocale)}
          </div>
          <div className="mt-1 text-[11px] text-[#99aabb] leading-snug">
            {yearFilter === 'all'
              ? t.overview.markedLikedCatalog
              : interpolate(t.overview.likedFilmsInYear, { year: yearFilter })}
          </div>
        </div>

        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1.5 text-xs text-[#99aabb]">
            <span className="leading-snug">{t.overview.watchlistSize}</span>
            <Bookmark className="w-4 h-4 text-[#40bcf4] shrink-0" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#eef2f6] tabular-nums">
            {metrics.watchlistCount.toLocaleString(numLocale)}
          </div>
          <div className="mt-1 text-[11px] text-[#99aabb] leading-snug">
            {t.overview.queuedNext}
          </div>
        </div>

        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1.5 text-xs text-[#99aabb]">
            <span className="leading-snug">{t.overview.rewatchRate}</span>
            <Repeat className="w-4 h-4 text-[#00e054] shrink-0" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#eef2f6] tabular-nums">
            {metrics.rewatchRate.toFixed(1)}%
          </div>
          <div className="mt-1 text-[11px] text-[#99aabb] tabular-nums leading-snug">
            {formatCount(metrics.rewatchCount, 'rewatch')} {t.overview.loggedSuffix}
          </div>
        </div>

        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1.5 text-xs text-[#99aabb]">
            <span className="leading-snug">{t.overview.longestStreak}</span>
            <Flame className="w-4 h-4 text-[#ff8000] shrink-0" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#eef2f6] tabular-nums">
            {formatCount(metrics.longestStreakDays, 'day')}
          </div>
          <div className="mt-1 text-[11px] text-[#99aabb] tabular-nums leading-snug">
            {streakRangeDisplay}
          </div>
        </div>

        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-1.5 text-xs text-[#99aabb]">
            <span className="leading-snug">{t.overview.totalWatchTime}</span>
            <Clock className="w-4 h-4 text-[#40bcf4] shrink-0" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#eef2f6] tabular-nums">
            {metrics.totalWatchMinutes > 0 ? formatHours(metrics.totalWatchMinutes) : '—'}
          </div>
          <div className="mt-1 text-[11px] text-[#99aabb] tabular-nums leading-snug">
            {metrics.enrichedInPeriodCount > 0
              ? `${t.overview.fromPrefix} ${formatCount(metrics.enrichedInPeriodCount, 'enrichedFilm')}`
              : t.overview.enrichToUnlock}
          </div>
        </div>
      </div>

      <ActivityHeatmap days={metrics.heatmapDays} yearFilter={yearFilter} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#eef2f6]">
              {t.overview.topRatedFilms} ({periodLabel})
            </h3>
            <Sparkles className="w-4 h-4 text-[#ff8000]" />
          </div>
          {metrics.topRatedFilms.length === 0 ? (
            <p className="text-sm text-[#99aabb]">{t.overview.noRatedFilms}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {metrics.topRatedFilms.map((film) => (
                <div
                  key={film.key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#2c3440] bg-[#14181c] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#eef2f6] truncate">{film.title}</div>
                    <div className="text-xs text-[#99aabb] tabular-nums">
                      {film.year ?? t.common.tba}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {film.liked && <Heart className="w-3.5 h-3.5 text-[#ff8000] fill-[#ff8000]" />}
                    <span className="rounded bg-[#00e054]/15 px-2 py-0.5 text-xs font-semibold text-[#00e054] tabular-nums">
                      {film.rating?.toFixed(1)} ★
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#eef2f6]">{t.overview.quickHighlights}</h3>

          <div className="rounded-lg border border-[#2c3440] bg-[#14181c] p-3.5">
            <div className="text-xs text-[#99aabb]">{t.overview.mostActiveMonth}</div>
            <div className="mt-1 text-base font-bold text-[#eef2f6] tabular-nums">
              {metrics.mostActiveMonth
                ? `${formatMonthYear(metrics.mostActiveMonth.label)} (${formatCount(metrics.mostActiveMonth.count, 'log')})`
                : t.overview.noDiaryLogs}
            </div>
          </div>

          <div className="rounded-lg border border-[#2c3440] bg-[#14181c] p-3.5">
            <div className="text-xs text-[#99aabb]">{t.overview.favoriteDecade}</div>
            <div className="mt-1 text-base font-bold text-[#eef2f6] tabular-nums">
              {metrics.favoriteDecade
                ? `${formatDecade(metrics.favoriteDecade.decade)} (${formatCount(metrics.favoriteDecade.count, 'film')})`
                : '—'}
            </div>
          </div>

          <div className="rounded-lg border border-[#2c3440] bg-[#14181c] p-3.5">
            <div className="text-xs text-[#99aabb]">{t.overview.ratingVsLiked}</div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              <div>
                <div className="text-[#99aabb]">{t.overview.likedAvg}</div>
                <div className="mt-0.5 text-sm font-bold text-[#ff8000] tabular-nums">
                  {metrics.likedAvgRating !== null ? `${metrics.likedAvgRating.toFixed(2)} ★` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[#99aabb]">{t.overview.otherAvg}</div>
                <div className="mt-0.5 text-sm font-bold text-[#40bcf4] tabular-nums">
                  {metrics.unlikedAvgRating !== null ? `${metrics.unlikedAvgRating.toFixed(2)} ★` : '—'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
