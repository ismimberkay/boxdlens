import { iso2ToNumericId } from '../services/countryCodes';
import type { MetadataCache, WatchedFilm } from '../types/letterboxd';

export interface CountryStat {
  iso: string;
  numericId: string | null;
  name: string;
  count: number;
  avgRating: number | null;
}

export interface DirectorStat {
  name: string;
  count: number;
  ratedCount: number;
  avgRating: number | null;
}

export interface GenreStat {
  genre: string;
  count: number;
  avgRating: number | null;
}

export interface RuntimeFilmRef {
  title: string;
  year: number | null;
  runtime: number;
}

export interface MetadataMetrics {
  enrichedCount: number;
  totalCount: number;
  coveragePct: number;
  countries: CountryStat[];
  countriesByNumericId: Record<string, CountryStat>;
  filmsByNumericId: Record<string, WatchedFilm[]>;
  mostWatchedDirectors: DirectorStat[];
  allDirectors: DirectorStat[];
  genres: GenreStat[];
  totalMinutes: number;
  averageMinutes: number | null;
  shortestFilm: RuntimeFilmRef | null;
  longestFilm: RuntimeFilmRef | null;
}

export function computeMetadataMetrics(
  films: WatchedFilm[],
  metadataCache: MetadataCache,
): MetadataMetrics {
  let enrichedCount = 0;

  const countryAcc = new Map<
    string,
    { iso: string; name: string; count: number; ratingSum: number; ratingCount: number }
  >();
  const directorAcc = new Map<
    string,
    { name: string; count: number; ratingSum: number; ratingCount: number }
  >();
  const genreAcc = new Map<
    string,
    { genre: string; count: number; ratingSum: number; ratingCount: number }
  >();
  const filmsByNumericMap = new Map<string, WatchedFilm[]>();

  let totalMinutes = 0;
  let runtimeFilmsCount = 0;
  let shortestFilm: RuntimeFilmRef | null = null;
  let longestFilm: RuntimeFilmRef | null = null;

  for (const film of films) {
    const meta = metadataCache[film.key];
    if (!meta || meta.notFound) {
      continue;
    }
    const hasUsefulData =
      meta.directors.length > 0 ||
      meta.countries.length > 0 ||
      meta.genres.length > 0 ||
      meta.runtime !== null;

    if (!hasUsefulData) {
      continue;
    }
    enrichedCount += 1;

    const seenNumericForFilm = new Set<string>();
    for (const c of meta.countries) {
      const iso = c.iso.toUpperCase();
      const entry = countryAcc.get(iso) ?? {
        iso,
        name: c.name || iso,
        count: 0,
        ratingSum: 0,
        ratingCount: 0,
      };
      entry.count += 1;
      if (film.rating !== null) {
        entry.ratingSum += film.rating;
        entry.ratingCount += 1;
      }
      countryAcc.set(iso, entry);

      const numericId = iso2ToNumericId(iso);
      if (numericId && !seenNumericForFilm.has(numericId)) {
        seenNumericForFilm.add(numericId);
        const list = filmsByNumericMap.get(numericId) ?? [];
        list.push(film);
        filmsByNumericMap.set(numericId, list);
      }
    }

    for (const dir of meta.directors) {
      const clean = dir.trim();
      if (!clean) {
        continue;
      }
      const entry = directorAcc.get(clean) ?? {
        name: clean,
        count: 0,
        ratingSum: 0,
        ratingCount: 0,
      };
      entry.count += 1;
      if (film.rating !== null) {
        entry.ratingSum += film.rating;
        entry.ratingCount += 1;
      }
      directorAcc.set(clean, entry);
    }

    for (const genre of meta.genres) {
      const clean = genre.trim();
      if (!clean) {
        continue;
      }
      const entry = genreAcc.get(clean) ?? {
        genre: clean,
        count: 0,
        ratingSum: 0,
        ratingCount: 0,
      };
      entry.count += 1;
      if (film.rating !== null) {
        entry.ratingSum += film.rating;
        entry.ratingCount += 1;
      }
      genreAcc.set(clean, entry);
    }

    if (typeof meta.runtime === 'number' && meta.runtime > 0) {
      totalMinutes += meta.runtime;
      runtimeFilmsCount += 1;
      if (!shortestFilm || meta.runtime < shortestFilm.runtime) {
        shortestFilm = { title: film.title, year: film.year, runtime: meta.runtime };
      }
      if (!longestFilm || meta.runtime > longestFilm.runtime) {
        longestFilm = { title: film.title, year: film.year, runtime: meta.runtime };
      }
    }
  }

  const countries: CountryStat[] = Array.from(countryAcc.values())
    .map((c) => ({
      iso: c.iso,
      numericId: iso2ToNumericId(c.iso),
      name: c.name,
      count: c.count,
      avgRating: c.ratingCount > 0 ? c.ratingSum / c.ratingCount : null,
    }))
    .sort((a, b) => b.count - a.count);

  const countriesByNumericAcc = new Map<
    string,
    {
      iso: string;
      numericId: string;
      name: string;
      count: number;
      ratingSum: number;
      ratingCount: number;
    }
  >();

  for (const c of countryAcc.values()) {
    const numericId = iso2ToNumericId(c.iso);
    if (!numericId) {
      continue;
    }
    const existing = countriesByNumericAcc.get(numericId);
    if (!existing) {
      countriesByNumericAcc.set(numericId, {
        iso: c.iso,
        numericId,
        name: c.name,
        count: c.count,
        ratingSum: c.ratingSum,
        ratingCount: c.ratingCount,
      });
    } else {
      if (c.count > existing.count) {
        existing.name = c.name;
        existing.iso = c.iso;
      }
      existing.count += c.count;
      existing.ratingSum += c.ratingSum;
      existing.ratingCount += c.ratingCount;
    }
  }

  const countriesByNumericId: Record<string, CountryStat> = {};
  countriesByNumericAcc.forEach((acc, numericId) => {
    countriesByNumericId[numericId] = {
      iso: acc.iso,
      numericId: acc.numericId,
      name: acc.name,
      count: acc.count,
      avgRating: acc.ratingCount > 0 ? acc.ratingSum / acc.ratingCount : null,
    };
  });

  const filmsByNumericId: Record<string, WatchedFilm[]> = {};
  filmsByNumericMap.forEach((list, numericId) => {
    filmsByNumericId[numericId] = [...list].sort((a, b) => {
      const ratingDiff = (b.rating ?? -1) - (a.rating ?? -1);
      if (ratingDiff !== 0) {
        return ratingDiff;
      }
      if (a.liked !== b.liked) {
        return a.liked ? -1 : 1;
      }
      return (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title);
    });
  });

  const allDirectors: DirectorStat[] = Array.from(directorAcc.values()).map((d) => ({
    name: d.name,
    count: d.count,
    ratedCount: d.ratingCount,
    avgRating: d.ratingCount > 0 ? d.ratingSum / d.ratingCount : null,
  }));

  const mostWatchedDirectors = [...allDirectors]
    .sort((a, b) => b.count - a.count || (b.avgRating ?? 0) - (a.avgRating ?? 0))
    .slice(0, 15);

  const genres: GenreStat[] = Array.from(genreAcc.values())
    .map((g) => ({
      genre: g.genre,
      count: g.count,
      avgRating: g.ratingCount > 0 ? g.ratingSum / g.ratingCount : null,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    enrichedCount,
    totalCount: films.length,
    coveragePct: films.length > 0 ? (enrichedCount / films.length) * 100 : 0,
    countries,
    countriesByNumericId,
    filmsByNumericId,
    mostWatchedDirectors,
    allDirectors,
    genres,
    totalMinutes,
    averageMinutes: runtimeFilmsCount > 0 ? Math.round(totalMinutes / runtimeFilmsCount) : null,
    shortestFilm,
    longestFilm,
  };
}

export function getHighestRatedDirectors(
  directors: DirectorStat[],
  minFilms: number,
): DirectorStat[] {
  return directors
    .filter((d) => d.count >= minFilms && d.avgRating !== null)
    .sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0) || b.count - a.count)
    .slice(0, 15);
}
