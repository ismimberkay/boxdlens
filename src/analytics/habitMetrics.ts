import type { FilteredPeriodData } from './filters';

export interface MonthlyVolumePoint {
  month: string;
  firstWatch: number;
  rewatch: number;
  total: number;
}

export interface WeekdayPoint {
  day: string;
  count: number;
}

export interface RatingBucket {
  rating: string;
  numeric: number;
  count: number;
}

export interface DecadePoint {
  decade: string;
  count: number;
}

export interface TagPoint {
  tag: string;
  count: number;
}

export interface HabitMetrics {
  monthlyVolume: MonthlyVolumePoint[];
  monthlyVolumeCapped: boolean;
  weekdayDistribution: WeekdayPoint[];
  ratingDistribution: RatingBucket[];
  meanRating: number | null;
  medianRating: number | null;
  decadeDistribution: DecadePoint[];
  firstWatchCount: number;
  rewatchCount: number;
  rewatchPercentage: number;
  topTags: TagPoint[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const RATING_STEPS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0];

function computeMedian(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

export function computeHabitMetrics(filtered: FilteredPeriodData): HabitMetrics {
  const { diary, activeFilms, allWatched, yearFilter } = filtered;

  const monthlyMap = new Map<string, { firstWatch: number; rewatch: number }>();
  let monthlyVolumeCapped = false;

  if (typeof yearFilter === 'number') {
    MONTHS.forEach((label) => {
      monthlyMap.set(label, { firstWatch: 0, rewatch: 0 });
    });
    for (const entry of diary) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.watchedDate)) {
        continue;
      }
      const mIdx = Number.parseInt(entry.watchedDate.slice(5, 7), 10) - 1;
      const label = MONTHS[mIdx];
      if (!label) {
        continue;
      }
      const bucket = monthlyMap.get(label)!;
      if (entry.rewatch) {
        bucket.rewatch += 1;
      } else {
        bucket.firstWatch += 1;
      }
    }
  } else {
    const ymKeys = new Set<string>();
    for (const entry of diary) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(entry.watchedDate)) {
        ymKeys.add(entry.watchedDate.slice(0, 7));
      }
    }
    monthlyVolumeCapped = ymKeys.size > 18;
    const sortedYms = Array.from(ymKeys).sort().slice(-18);
    sortedYms.forEach((ym) => {
      monthlyMap.set(ym, { firstWatch: 0, rewatch: 0 });
    });
    for (const entry of diary) {
      const ym = entry.watchedDate.slice(0, 7);
      const bucket = monthlyMap.get(ym);
      if (!bucket) {
        continue;
      }
      if (entry.rewatch) {
        bucket.rewatch += 1;
      } else {
        bucket.firstWatch += 1;
      }
    }
  }

  const monthlyVolume: MonthlyVolumePoint[] = Array.from(monthlyMap.entries()).map(
    ([key, val]) => {
      let label = key;
      if (key.includes('-')) {
        const [y, m] = key.split('-');
        const mLabel = MONTHS[Number.parseInt(m, 10) - 1] ?? m;
        label = `${mLabel} '${y.slice(2)}`;
      }
      return {
        month: label,
        firstWatch: val.firstWatch,
        rewatch: val.rewatch,
        total: val.firstWatch + val.rewatch,
      };
    },
  );

  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
  for (const entry of diary) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.watchedDate)) {
      continue;
    }
    const dt = new Date(`${entry.watchedDate}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime())) {
      weekdayCounts[dt.getUTCDay()] += 1;
    }
  }
  const orderedIndices = [1, 2, 3, 4, 5, 6, 0];
  const weekdayDistribution: WeekdayPoint[] = orderedIndices.map((idx) => ({
    day: WEEKDAYS[idx],
    count: weekdayCounts[idx],
  }));

  const ratingsPool: number[] =
    yearFilter === 'all'
      ? allWatched.map((f) => f.rating).filter((r): r is number => r !== null)
      : diary.map((d) => d.rating).filter((r): r is number => r !== null);

  const ratingCounts = new Map<number, number>();
  RATING_STEPS.forEach((step) => ratingCounts.set(step, 0));
  for (const r of ratingsPool) {
    const snapped = Math.round(r * 2) / 2;
    if (ratingCounts.has(snapped)) {
      ratingCounts.set(snapped, (ratingCounts.get(snapped) ?? 0) + 1);
    }
  }

  const ratingDistribution: RatingBucket[] = RATING_STEPS.map((step) => ({
    rating: step.toFixed(1),
    numeric: step,
    count: ratingCounts.get(step) ?? 0,
  }));

  const meanRating =
    ratingsPool.length > 0
      ? ratingsPool.reduce((sum, v) => sum + v, 0) / ratingsPool.length
      : null;
  const medianRating = computeMedian(ratingsPool);

  const decadeMap = new Map<number, number>();
  for (const film of activeFilms) {
    if (film.year !== null) {
      const dec = Math.floor(film.year / 10) * 10;
      decadeMap.set(dec, (decadeMap.get(dec) ?? 0) + 1);
    }
  }
  const decadeDistribution: DecadePoint[] = Array.from(decadeMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([dec, count]) => ({
      decade: `${dec}s`,
      count,
    }));

  const rewatchCount = diary.filter((d) => d.rewatch).length;
  const firstWatchCount = diary.length - rewatchCount;
  const rewatchPercentage = diary.length > 0 ? (rewatchCount / diary.length) * 100 : 0;

  const tagCounts = new Map<string, number>();
  for (const entry of diary) {
    for (const tag of entry.tags) {
      const normalized = tag.trim().toLowerCase();
      if (normalized) {
        tagCounts.set(normalized, (tagCounts.get(normalized) ?? 0) + 1);
      }
    }
  }
  const topTags: TagPoint[] = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([tag, count]) => ({ tag, count }));

  return {
    monthlyVolume,
    monthlyVolumeCapped,
    weekdayDistribution,
    ratingDistribution,
    meanRating,
    medianRating,
    decadeDistribution,
    firstWatchCount,
    rewatchCount,
    rewatchPercentage,
    topTags,
  };
}
