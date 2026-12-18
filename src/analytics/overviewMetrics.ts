import type {
  DiaryEntry,
  MetadataCache,
  WatchedFilm,
  YearFilter,
} from '../types/letterboxd';
import type { FilteredPeriodData } from './filters';

export interface HeatmapDay {
  date: string;
  count: number;
  titles: string[];
  weekday: number;
}

export interface OverviewMetrics {
  totalWatchedCatalog: number;
  diaryLogsCount: number;
  uniqueDiaryFilmsCount: number;
  averageRating: number | null;
  ratedCount: number;
  likedCount: number;
  watchlistCount: number;
  rewatchCount: number;
  rewatchRate: number;
  longestStreakDays: number;
  longestStreakRange: string | null;
  totalWatchMinutes: number;
  enrichedInPeriodCount: number;
  mostActiveMonth: { label: string; count: number } | null;
  favoriteDecade: { decade: string; count: number } | null;
  topRatedFilms: WatchedFilm[];
  likedAvgRating: number | null;
  unlikedAvgRating: number | null;
  heatmapDays: HeatmapDay[];
  heatmapYearLabel: string;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function toIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeLongestStreak(diary: DiaryEntry[]): { days: number; range: string | null } {
  const uniqueDates = Array.from(
    new Set(diary.map((d) => d.watchedDate).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))),
  ).sort();

  if (uniqueDates.length === 0) {
    return { days: 0, range: null };
  }

  let bestLen = 1;
  let bestStart = uniqueDates[0];
  let bestEnd = uniqueDates[0];

  let curLen = 1;
  let curStart = uniqueDates[0];

  for (let i = 1; i < uniqueDates.length; i += 1) {
    const prev = Date.parse(`${uniqueDates[i - 1]}T00:00:00Z`);
    const curr = Date.parse(`${uniqueDates[i]}T00:00:00Z`);
    const diffDays = Math.round((curr - prev) / 86400000);
    if (diffDays === 1) {
      curLen += 1;
      if (curLen > bestLen) {
        bestLen = curLen;
        bestStart = curStart;
        bestEnd = uniqueDates[i];
      }
    } else {
      curLen = 1;
      curStart = uniqueDates[i];
    }
  }

  return {
    days: bestLen,
    range: bestLen > 1 ? `${bestStart} to ${bestEnd}` : bestStart,
  };
}

function buildHeatmap(
  diary: DiaryEntry[],
  yearFilter: YearFilter,
): { days: HeatmapDay[]; label: string } {
  const map = new Map<string, string[]>();
  for (const entry of diary) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.watchedDate)) {
      continue;
    }
    const list = map.get(entry.watchedDate) ?? [];
    list.push(entry.title);
    map.set(entry.watchedDate, list);
  }

  let startDate: Date;
  let endDate: Date;
  let label: string;

  if (typeof yearFilter === 'number') {
    startDate = new Date(Date.UTC(yearFilter, 0, 1));
    endDate = new Date(Date.UTC(yearFilter, 11, 31));
    label = String(yearFilter);
  } else {
    const sortedDates = Array.from(map.keys()).sort();
    const latestStr = sortedDates[sortedDates.length - 1];
    const anchor = latestStr ? new Date(`${latestStr}T00:00:00Z`) : new Date();
    endDate = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), anchor.getUTCDate()));
    startDate = new Date(endDate.getTime() - 364 * 86400000);
    label = 'Last 365 Days';
  }

  const days: HeatmapDay[] = [];
  const cursor = new Date(startDate.getTime());
  while (cursor.getTime() <= endDate.getTime()) {
    const iso = toIsoDate(cursor);
    const titles = map.get(iso) ?? [];
    days.push({
      date: iso,
      count: titles.length,
      titles,
      weekday: cursor.getUTCDay(),
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return { days, label };
}

export function computeOverviewMetrics(
  filtered: FilteredPeriodData,
  watchlistCount: number,
  metadataCache: MetadataCache,
): OverviewMetrics {
  const { diary, activeFilms, allWatched, yearFilter } = filtered;

  const ratingsPool: number[] =
    yearFilter === 'all'
      ? allWatched.map((f) => f.rating).filter((r): r is number => r !== null)
      : diary.map((d) => d.rating).filter((r): r is number => r !== null);

  const averageRating =
    ratingsPool.length > 0
      ? ratingsPool.reduce((sum, r) => sum + r, 0) / ratingsPool.length
      : null;

  const rewatchCount = diary.filter((d) => d.rewatch).length;
  const rewatchRate = diary.length > 0 ? (rewatchCount / diary.length) * 100 : 0;

  const streak = computeLongestStreak(diary);

  let totalWatchMinutes = 0;
  let enrichedInPeriodCount = 0;
  if (yearFilter === 'all') {
    for (const film of allWatched) {
      const meta = metadataCache[film.key];
      if (meta && meta.runtime) {
        totalWatchMinutes += meta.runtime * Math.max(1, film.watchCount);
        enrichedInPeriodCount += 1;
      }
    }
  } else {
    const countedKeys = new Set<string>();
    for (const entry of diary) {
      const meta = metadataCache[entry.filmKey];
      if (meta && meta.runtime) {
        totalWatchMinutes += meta.runtime;
        countedKeys.add(entry.filmKey);
      }
    }
    enrichedInPeriodCount = countedKeys.size;
  }

  const monthCounts = new Map<string, number>();
  for (const entry of diary) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.watchedDate)) {
      continue;
    }
    const ym = entry.watchedDate.slice(0, 7);
    monthCounts.set(ym, (monthCounts.get(ym) ?? 0) + 1);
  }
  let mostActiveMonth: { label: string; count: number } | null = null;
  monthCounts.forEach((count, ym) => {
    if (!mostActiveMonth || count > mostActiveMonth.count) {
      const [y, m] = ym.split('-');
      const monthName = MONTH_NAMES[Number.parseInt(m, 10) - 1] ?? m;
      mostActiveMonth = { label: `${monthName} ${y}`, count };
    }
  });

  const decadeCounts = new Map<number, number>();
  for (const film of activeFilms) {
    if (film.year !== null) {
      const dec = Math.floor(film.year / 10) * 10;
      decadeCounts.set(dec, (decadeCounts.get(dec) ?? 0) + 1);
    }
  }
  let favoriteDecade: { decade: string; count: number } | null = null;
  decadeCounts.forEach((count, dec) => {
    if (!favoriteDecade || count > favoriteDecade.count) {
      favoriteDecade = { decade: `${dec}s`, count };
    }
  });

  const scoredFilms: WatchedFilm[] = activeFilms;

  const topRatedFilms = [...scoredFilms]
    .filter((f) => f.rating !== null)
    .sort((a, b) => {
      const diff = (b.rating ?? 0) - (a.rating ?? 0);
      if (diff !== 0) {
        return diff;
      }
      if (a.liked !== b.liked) {
        return a.liked ? -1 : 1;
      }
      return (b.year ?? 0) - (a.year ?? 0);
    })
    .slice(0, 6);

  const likedRatings = scoredFilms
    .filter((f) => f.liked && f.rating !== null)
    .map((f) => f.rating as number);
  const unlikedRatings = scoredFilms
    .filter((f) => !f.liked && f.rating !== null)
    .map((f) => f.rating as number);

  const likedAvgRating =
    likedRatings.length > 0
      ? likedRatings.reduce((s, r) => s + r, 0) / likedRatings.length
      : null;
  const unlikedAvgRating =
    unlikedRatings.length > 0
      ? unlikedRatings.reduce((s, r) => s + r, 0) / unlikedRatings.length
      : null;

  const heatmap = buildHeatmap(diary, yearFilter);
  const uniqueDiaryFilmsCount = new Set(diary.map((d) => d.filmKey)).size;

  return {
    totalWatchedCatalog: allWatched.length,
    diaryLogsCount: diary.length,
    uniqueDiaryFilmsCount,
    averageRating,
    ratedCount: ratingsPool.length,
    likedCount: activeFilms.filter((f) => f.liked).length,
    watchlistCount,
    rewatchCount,
    rewatchRate,
    longestStreakDays: streak.days,
    longestStreakRange: streak.range,
    totalWatchMinutes,
    enrichedInPeriodCount,
    mostActiveMonth,
    favoriteDecade,
    topRatedFilms,
    likedAvgRating,
    unlikedAvgRating,
    heatmapDays: heatmap.days,
    heatmapYearLabel: heatmap.label,
  };
}
