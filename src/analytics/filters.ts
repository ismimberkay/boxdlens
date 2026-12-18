import type {
  BoxdLensDataset,
  DiaryEntry,
  ReviewEntry,
  WatchedFilm,
  YearFilter,
} from '../types/letterboxd';

export interface FilteredPeriodData {
  yearFilter: YearFilter;
  diary: DiaryEntry[];
  reviews: ReviewEntry[];
  activeFilms: WatchedFilm[];
  allWatched: WatchedFilm[];
}

export function getEntryYear(dateStr: string): number | null {
  if (!dateStr || dateStr.length < 4) {
    return null;
  }
  const y = Number.parseInt(dateStr.slice(0, 4), 10);
  return Number.isNaN(y) ? null : y;
}

export function filterDatasetByYear(
  dataset: BoxdLensDataset,
  yearFilter: YearFilter,
): FilteredPeriodData {
  if (yearFilter === 'all') {
    return {
      yearFilter,
      diary: dataset.diary,
      reviews: dataset.reviews,
      activeFilms: dataset.watched,
      allWatched: dataset.watched,
    };
  }

  const diary = dataset.diary.filter((entry) => getEntryYear(entry.watchedDate) === yearFilter);
  const reviews = dataset.reviews.filter(
    (entry) => getEntryYear(entry.watchedDate || entry.loggedDate) === yearFilter,
  );

  const watchedByKey = new Map<string, WatchedFilm>();
  dataset.watched.forEach((f) => watchedByKey.set(f.key, f));

  const periodRatingByFilm = new Map<string, { rating: number; date: string }>();
  for (const entry of diary) {
    if (entry.rating === null) {
      continue;
    }
    const entryDate = entry.watchedDate || entry.loggedDate;
    const existing = periodRatingByFilm.get(entry.filmKey);
    if (!existing || entryDate >= existing.date) {
      periodRatingByFilm.set(entry.filmKey, { rating: entry.rating, date: entryDate });
    }
  }

  const seenKeys = new Set<string>();
  const activeFilms: WatchedFilm[] = [];
  for (const entry of diary) {
    if (seenKeys.has(entry.filmKey)) {
      continue;
    }
    seenKeys.add(entry.filmKey);
    const matched = watchedByKey.get(entry.filmKey);
    if (matched) {
      activeFilms.push({
        ...matched,
        rating: periodRatingByFilm.get(entry.filmKey)?.rating ?? null,
      });
    }
  }

  return {
    yearFilter,
    diary,
    reviews,
    activeFilms,
    allWatched: dataset.watched,
  };
}
