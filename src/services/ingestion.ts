import JSZip from 'jszip';
import Papa from 'papaparse';
import { resolveCountryIso2 } from './countryCodes';
import { CURRENT_DATASET_SCHEMA_VERSION } from './storage';
import type {
  BoxdLensDataset,
  CountryRef,
  DiaryEntry,
  FavoriteFilm,
  FilmMetadata,
  IngestionErrorCode,
  IngestionResult,
  IngestionSummary,
  LetterboxdList,
  LetterboxdListItem,
  MetadataCache,
  ReviewEntry,
  UserProfile,
  WatchedFilm,
  WatchlistFilm,
} from '../types/letterboxd';

type CsvCategory =
  | 'watched'
  | 'diary'
  | 'ratings'
  | 'reviews'
  | 'watchlist'
  | 'profile'
  | 'comments'
  | 'likes_films'
  | 'likes_reviews'
  | 'likes_lists'
  | 'list'
  | 'unknown';

interface RawCsvFile {
  path: string;
  content: string;
}

type CsvRow = Record<string, string | undefined>;

export class IngestionError extends Error {
  readonly code: IngestionErrorCode;

  constructor(code: IngestionErrorCode) {
    super(code);
    this.name = 'IngestionError';
    this.code = code;
  }
}

export function normalizeTitle(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function parseYear(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (Number.isNaN(parsed) || parsed < 1870 || parsed > 2100) {
    return null;
  }
  return parsed;
}

export function parseRating(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const num = Number.parseFloat(trimmed);
  if (Number.isNaN(num) || num <= 0 || num > 5) {
    return null;
  }
  return Math.round(num * 2) / 2;
}

export function parseTags(raw: string | undefined): string[] {
  if (!raw) {
    return [];
  }
  return raw
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
}

export function buildCanonicalKey(
  title: string,
  year: number | null,
  uri?: string,
): string {
  const norm = normalizeTitle(title);
  if (year !== null) {
    return `${norm}::${year}`;
  }
  if (norm.length > 0) {
    return `${norm}::unknown`;
  }
  if (uri && uri.trim().length > 0) {
    return uri.trim().toLowerCase();
  }
  return '::unknown';
}

function normalizePath(rawPath: string): string {
  return rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
}

function isIgnoredPath(path: string): boolean {
  const lower = normalizePath(path).toLowerCase();
  if (
    lower.includes('__macosx/') ||
    lower.startsWith('deleted/') ||
    lower.includes('/deleted/') ||
    lower.startsWith('orphaned/') ||
    lower.includes('/orphaned/')
  ) {
    return true;
  }
  const filename = lower.split('/').pop() ?? '';
  if (!filename.endsWith('.csv')) {
    return true;
  }
  if (/\(\d+\)\.csv$/i.test(filename)) {
    return true;
  }
  return false;
}

function stripExportRootPrefix(path: string): string {
  const parts = normalizePath(path).split('/');
  if (parts.length > 1 && parts[0].toLowerCase().startsWith('letterboxd-')) {
    return parts.slice(1).join('/');
  }
  return parts.join('/');
}

function getHeaderSet(fields: string[]): Set<string> {
  return new Set(fields.map((f) => f.trim().toLowerCase()));
}

function classifyCsv(path: string, fields: string[], rawText: string): CsvCategory {
  const relPath = stripExportRootPrefix(path).toLowerCase();
  const fileName = relPath.split('/').pop() ?? '';
  const headers = getHeaderSet(fields);

  if (relPath.startsWith('lists/') || rawText.trimStart().startsWith('Letterboxd list export')) {
    return 'list';
  }
  if (relPath === 'likes/films.csv') {
    return 'likes_films';
  }
  if (relPath === 'likes/reviews.csv') {
    return 'likes_reviews';
  }
  if (relPath === 'likes/lists.csv') {
    return 'likes_lists';
  }

  if (headers.has('username') && headers.has('date joined')) {
    return 'profile';
  }
  if (headers.has('comment') && headers.has('content')) {
    return 'comments';
  }
  if (headers.has('review') && headers.has('name')) {
    return 'reviews';
  }
  if (headers.has('watched date') && headers.has('rewatch') && headers.has('name')) {
    return 'diary';
  }
  if (headers.has('rating') && headers.has('name') && !headers.has('watched date')) {
    return 'ratings';
  }
  if (headers.has('content') && headers.has('date') && !headers.has('comment')) {
    if (fileName.includes('list')) {
      return 'likes_lists';
    }
    return 'likes_reviews';
  }
  if (headers.has('name') && headers.has('year') && headers.has('letterboxd uri')) {
    if (fileName.includes('watchlist')) {
      return 'watchlist';
    }
    if (fileName.includes('like') || fileName.includes('films')) {
      return 'likes_films';
    }
    if (fileName.includes('watched')) {
      return 'watched';
    }
    return 'watched';
  }

  return 'unknown';
}

function parseCsvRows(content: string): { fields: string[]; rows: CsvRow[] } {
  const result = Papa.parse<CsvRow>(content, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  const fields = result.meta.fields ?? [];
  const rows = result.data.filter((row) =>
    Object.values(row).some((v) => typeof v === 'string' && v.trim().length > 0),
  );
  return { fields, rows };
}

function parseListCsv(path: string, content: string): LetterboxdList | null {
  const parsed = Papa.parse<string[]>(content, {
    header: false,
    skipEmptyLines: false,
  });
  const rows = parsed.data;
  if (rows.length < 4) {
    return null;
  }

  let metaHeaderIdx = -1;
  let itemsHeaderIdx = -1;

  for (let i = 0; i < Math.min(rows.length, 15); i += 1) {
    const joined = rows[i].map((c) => (c ?? '').trim().toLowerCase());
    if (metaHeaderIdx === -1 && joined.includes('name') && joined.includes('url')) {
      metaHeaderIdx = i;
    }
    if (joined.includes('position') && joined.includes('name') && joined.includes('url')) {
      itemsHeaderIdx = i;
      break;
    }
  }

  const fallbackName = (stripExportRootPrefix(path).split('/').pop() ?? 'Untitled List')
    .replace(/\.csv$/i, '')
    .replace(/[-_]+/g, ' ');

  let listName = fallbackName;
  let listDate = '';
  let listTags: string[] = [];
  let listUrl = '';
  let listDescription = '';

  if (metaHeaderIdx !== -1 && metaHeaderIdx + 1 < rows.length) {
    const metaCols = rows[metaHeaderIdx].map((c) => (c ?? '').trim().toLowerCase());
    const metaVals = rows[metaHeaderIdx + 1];
    const getMeta = (col: string): string => {
      const idx = metaCols.indexOf(col);
      return idx >= 0 && metaVals[idx] ? metaVals[idx].trim() : '';
    };
    listName = getMeta('name') || fallbackName;
    listDate = getMeta('date');
    listTags = parseTags(getMeta('tags'));
    listUrl = getMeta('url');
    listDescription = getMeta('description');
  }

  const items: LetterboxdListItem[] = [];
  if (itemsHeaderIdx !== -1) {
    const itemCols = rows[itemsHeaderIdx].map((c) => (c ?? '').trim().toLowerCase());
    const posIdx = itemCols.indexOf('position');
    const nameIdx = itemCols.indexOf('name');
    const yearIdx = itemCols.indexOf('year');
    const urlIdx = itemCols.indexOf('url');
    const descIdx = itemCols.indexOf('description');

    for (let i = itemsHeaderIdx + 1; i < rows.length; i += 1) {
      const r = rows[i];
      const title = nameIdx >= 0 && r[nameIdx] ? r[nameIdx].trim() : '';
      if (!title) {
        continue;
      }
      const year = yearIdx >= 0 ? parseYear(r[yearIdx]) : null;
      const uri = urlIdx >= 0 && r[urlIdx] ? r[urlIdx].trim() : '';
      const posRaw = posIdx >= 0 && r[posIdx] ? Number.parseInt(r[posIdx], 10) : items.length + 1;
      items.push({
        position: Number.isNaN(posRaw) ? items.length + 1 : posRaw,
        filmKey: buildCanonicalKey(title, year, uri),
        title,
        year,
        uri,
        description: descIdx >= 0 && r[descIdx] ? r[descIdx].trim() : '',
      });
    }
  }

  if (items.length === 0) {
    return null;
  }

  return {
    id: `${normalizeTitle(listName)}::${listDate || path}`,
    name: listName,
    date: listDate,
    tags: listTags,
    url: listUrl,
    description: listDescription,
    items,
  };
}

function extractEmbeddedMetadata(
  row: CsvRow,
  key: string,
  target: MetadataCache,
): boolean {
  const directorRaw = (row['Director'] ?? row['Directors'] ?? '').trim();
  const countryRaw = (row['Country'] ?? row['Countries'] ?? '').trim();
  const genresRaw = (row['Genres'] ?? row['Genre'] ?? '').trim();
  const runtimeRaw = (row['Runtime'] ?? '').trim();

  if (!directorRaw && !countryRaw && !genresRaw && !runtimeRaw) {
    return false;
  }

  const directors = directorRaw
    ? directorRaw.split(/[,;|]/).map((s) => s.trim()).filter(Boolean)
    : [];
  const countries: CountryRef[] = countryRaw
    ? countryRaw
        .split(/[,;|]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name) => ({ iso: resolveCountryIso2(name), name }))
    : [];
  const genres = genresRaw
    ? genresRaw.split(/[,;|]/).map((s) => s.trim()).filter(Boolean)
    : [];
  const runtimeNum = runtimeRaw ? Number.parseInt(runtimeRaw, 10) : Number.NaN;
  const runtime = !Number.isNaN(runtimeNum) && runtimeNum > 0 ? runtimeNum : null;

  const existing = target[key];
  const merged: FilmMetadata = {
    tmdbId: existing?.tmdbId ?? null,
    directors: directors.length > 0 ? directors : existing?.directors ?? [],
    countries: countries.length > 0 ? countries : existing?.countries ?? [],
    genres: genres.length > 0 ? genres : existing?.genres ?? [],
    runtime: runtime ?? existing?.runtime ?? null,
    posterPath: existing?.posterPath ?? null,
    source: 'csv',
    fetchedAt: new Date().toISOString(),
  };
  target[key] = merged;
  return true;
}

async function readFilesToRawCsvs(files: File[]): Promise<{
  csvs: RawCsvFile[];
  ignoredCount: number;
  warnings: string[];
}> {
  const csvs: RawCsvFile[] = [];
  let ignoredCount = 0;
  const warnings: string[] = [];

  for (const file of files) {
    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.zip')) {
      try {
        const zip = await JSZip.loadAsync(file);
        const entries = Object.values(zip.files);
        for (const entry of entries) {
          if (entry.dir) {
            continue;
          }
          if (isIgnoredPath(entry.name)) {
            ignoredCount += 1;
            continue;
          }
          const content = await entry.async('string');
          csvs.push({ path: entry.name, content });
        }
      } catch {
        warnings.push(`Failed to extract ZIP archive "${file.name}".`);
      }
    } else if (lowerName.endsWith('.csv')) {
      const rawPath = file.webkitRelativePath || file.name;
      if (isIgnoredPath(rawPath)) {
        ignoredCount += 1;
        continue;
      }
      const content = await file.text();
      csvs.push({ path: rawPath, content });
    } else {
      ignoredCount += 1;
    }
  }

  return { csvs, ignoredCount, warnings };
}

export async function ingestLetterboxdFiles(files: File[]): Promise<IngestionResult> {
  const { csvs, ignoredCount, warnings } = await readFilesToRawCsvs(files);
  const embeddedMetadata: MetadataCache = {};
  let embeddedMetadataCount = 0;

  const watchedRows: CsvRow[] = [];
  const diaryRows: CsvRow[] = [];
  const ratingRows: CsvRow[] = [];
  const reviewRows: CsvRow[] = [];
  const watchlistRows: CsvRow[] = [];
  const profileRows: CsvRow[] = [];
  const commentRows: CsvRow[] = [];
  const likedFilmRows: CsvRow[] = [];
  const likedReviewRows: CsvRow[] = [];
  const likedListRows: CsvRow[] = [];
  const lists: LetterboxdList[] = [];
  const seenListIds = new Set<string>();

  let filesProcessed = 0;
  let filesIgnored = ignoredCount;

  for (const csv of csvs) {
    if (!csv.content.trim()) {
      filesIgnored += 1;
      continue;
    }

    const preview = parseCsvRows(csv.content);
    const category = classifyCsv(csv.path, preview.fields, csv.content);

    if (category === 'list') {
      const parsedList = parseListCsv(csv.path, csv.content);
      if (parsedList) {
        if (!seenListIds.has(parsedList.id)) {
          seenListIds.add(parsedList.id);
          lists.push(parsedList);
        }
        filesProcessed += 1;
      } else {
        filesIgnored += 1;
      }
      continue;
    }

    if (preview.rows.length === 0) {
      filesIgnored += 1;
      continue;
    }

    filesProcessed += 1;
    switch (category) {
      case 'watched':
        watchedRows.push(...preview.rows);
        break;
      case 'diary':
        diaryRows.push(...preview.rows);
        break;
      case 'ratings':
        ratingRows.push(...preview.rows);
        break;
      case 'reviews':
        reviewRows.push(...preview.rows);
        break;
      case 'watchlist':
        watchlistRows.push(...preview.rows);
        break;
      case 'profile':
        profileRows.push(...preview.rows);
        break;
      case 'comments':
        commentRows.push(...preview.rows);
        break;
      case 'likes_films':
        likedFilmRows.push(...preview.rows);
        break;
      case 'likes_reviews':
        likedReviewRows.push(...preview.rows);
        break;
      case 'likes_lists':
        likedListRows.push(...preview.rows);
        break;
      default:
        filesProcessed -= 1;
        filesIgnored += 1;
        break;
    }
  }

  const watchedMap = new Map<string, WatchedFilm>();
  const uriToFilm = new Map<string, WatchedFilm>();

  const ensureWatchedFilm = (
    title: string,
    year: number | null,
    uri: string,
    dateAdded: string,
  ): WatchedFilm => {
    const key = buildCanonicalKey(title, year, uri);
    const existing = watchedMap.get(key);
    if (existing) {
      if (!existing.uri && uri) {
        existing.uri = uri;
        uriToFilm.set(uri.trim().toLowerCase(), existing);
      }
      if (!existing.dateAdded && dateAdded) {
        existing.dateAdded = dateAdded;
      }
      return existing;
    }
    const film: WatchedFilm = {
      key,
      title: title.trim(),
      year,
      uri: uri.trim(),
      dateAdded: dateAdded.trim(),
      rating: null,
      liked: false,
      rewatchCount: 0,
      watchCount: 0,
      lastWatchedDate: null,
      tags: [],
    };
    watchedMap.set(key, film);
    if (film.uri) {
      uriToFilm.set(film.uri.toLowerCase(), film);
    }
    return film;
  };

  for (const row of watchedRows) {
    const title = (row['Name'] ?? '').trim();
    if (!title) {
      continue;
    }
    const year = parseYear(row['Year']);
    const uri = (row['Letterboxd URI'] ?? '').trim();
    const dateAdded = (row['Date'] ?? '').trim();
    const film = ensureWatchedFilm(title, year, uri, dateAdded);
    if (extractEmbeddedMetadata(row, film.key, embeddedMetadata)) {
      embeddedMetadataCount += 1;
    }
  }

  const authoritativeRatedKeys = new Set<string>();
  let validRatingsCount = 0;
  for (const row of ratingRows) {
    const title = (row['Name'] ?? '').trim();
    if (!title) {
      continue;
    }
    const rating = parseRating(row['Rating']);
    if (rating === null) {
      continue;
    }
    const year = parseYear(row['Year']);
    const uri = (row['Letterboxd URI'] ?? '').trim();
    const dateAdded = (row['Date'] ?? '').trim();
    const film = ensureWatchedFilm(title, year, uri, dateAdded);
    film.rating = rating;
    authoritativeRatedKeys.add(film.key);
    validRatingsCount += 1;
    if (extractEmbeddedMetadata(row, film.key, embeddedMetadata)) {
      embeddedMetadataCount += 1;
    }
  }

  const diary: DiaryEntry[] = [];
  const yearsSet = new Set<number>();
  const diaryRatingDates = new Map<string, string>();
  const seenDiary = new Set<string>();

  diaryRows.forEach((row, index) => {
    const title = (row['Name'] ?? '').trim();
    if (!title) {
      return;
    }
    const year = parseYear(row['Year']);
    const uri = (row['Letterboxd URI'] ?? '').trim();
    const loggedDate = (row['Date'] ?? '').trim();
    const watchedDate = row['Watched Date']?.trim() || loggedDate;
    const rating = parseRating(row['Rating']);
    const rewatch = (row['Rewatch'] ?? '').trim().toLowerCase() === 'yes';
    const tags = parseTags(row['Tags']);

    const filmKeyCandidate = buildCanonicalKey(title, year, '');
    const diaryDedupKey = `${filmKeyCandidate}|${watchedDate}|${loggedDate}|${rating ?? ''}|${rewatch}`;
    if (seenDiary.has(diaryDedupKey)) {
      return;
    }
    seenDiary.add(diaryDedupKey);

    const film = ensureWatchedFilm(title, year, '', loggedDate);
    const filmKey = film.key;
    film.watchCount += 1;
    if (rewatch) {
      film.rewatchCount += 1;
    }
    if (rating !== null && !authoritativeRatedKeys.has(filmKey)) {
      const prevRatingDate = diaryRatingDates.get(filmKey) ?? '';
      if (film.rating === null || watchedDate >= prevRatingDate) {
        film.rating = rating;
        diaryRatingDates.set(filmKey, watchedDate);
      }
    }
    if (watchedDate && (!film.lastWatchedDate || watchedDate > film.lastWatchedDate)) {
      film.lastWatchedDate = watchedDate;
    }
    if (tags.length > 0) {
      const mergedTags = new Set([...film.tags, ...tags]);
      film.tags = Array.from(mergedTags);
    }

    if (watchedDate.length >= 4) {
      const parsedWatchYear = Number.parseInt(watchedDate.slice(0, 4), 10);
      if (!Number.isNaN(parsedWatchYear) && parsedWatchYear >= 1990 && parsedWatchYear <= 2100) {
        yearsSet.add(parsedWatchYear);
      }
    }

    if (extractEmbeddedMetadata(row, filmKey, embeddedMetadata)) {
      embeddedMetadataCount += 1;
    }

    diary.push({
      id: `${filmKey}::${watchedDate || loggedDate}::${index}`,
      filmKey,
      title,
      year,
      uri,
      loggedDate,
      watchedDate,
      rating,
      rewatch,
      tags,
    });
  });

  diary.sort((a, b) => (b.watchedDate || b.loggedDate).localeCompare(a.watchedDate || a.loggedDate));

  const likedKeys = new Set<string>();
  for (const row of likedFilmRows) {
    const title = (row['Name'] ?? '').trim();
    if (!title) {
      continue;
    }
    const year = parseYear(row['Year']);
    const uri = (row['Letterboxd URI'] ?? '').trim();
    const key = buildCanonicalKey(title, year, uri);
    const film = watchedMap.get(key) ?? (uri ? uriToFilm.get(uri.toLowerCase()) : undefined);
    if (film) {
      film.liked = true;
      likedKeys.add(film.key);
    } else {
      likedKeys.add(key);
    }
  }

  const reviews: ReviewEntry[] = [];
  const seenReviews = new Set<string>();
  reviewRows.forEach((row, index) => {
    const title = (row['Name'] ?? '').trim();
    const reviewText = (row['Review'] ?? '').trim();
    if (!title || !reviewText) {
      return;
    }
    const year = parseYear(row['Year']);
    const uri = (row['Letterboxd URI'] ?? '').trim();
    const loggedDate = (row['Date'] ?? '').trim();
    const watchedDate = row['Watched Date']?.trim() || loggedDate;
    const rating = parseRating(row['Rating']);
    const rewatch = (row['Rewatch'] ?? '').trim().toLowerCase() === 'yes';
    const tags = parseTags(row['Tags']);
    const filmKey = buildCanonicalKey(title, year, uri);
    const reviewDedupKey = `${filmKey}|${watchedDate}|${reviewText}`;
    if (seenReviews.has(reviewDedupKey)) {
      return;
    }
    seenReviews.add(reviewDedupKey);

    reviews.push({
      id: `rev::${filmKey}::${watchedDate || loggedDate}::${index}`,
      filmKey,
      title,
      year,
      uri,
      loggedDate,
      watchedDate,
      rating,
      rewatch,
      review: reviewText,
      tags,
    });
  });
  reviews.sort((a, b) => (b.watchedDate || b.loggedDate).localeCompare(a.watchedDate || a.loggedDate));

  const seenComments = new Set<string>();
  for (const row of commentRows) {
    const date = (row['Date'] ?? '').trim();
    const content = (row['Content'] ?? '').trim();
    const comment = (row['Comment'] ?? '').trim();
    if (!date && !content && !comment) {
      continue;
    }
    seenComments.add(`${date}|${content}|${comment}`);
  }

  const seenLikedReviews = new Set<string>();
  for (const row of likedReviewRows) {
    const date = (row['Date'] ?? '').trim();
    const content = (row['Content'] ?? '').trim();
    if (!date && !content) {
      continue;
    }
    seenLikedReviews.add(`${date}|${content}`);
  }

  const seenLikedLists = new Set<string>();
  for (const row of likedListRows) {
    const date = (row['Date'] ?? '').trim();
    const content = (row['Content'] ?? '').trim();
    if (!date && !content) {
      continue;
    }
    seenLikedLists.add(`${date}|${content}`);
  }

  const watchlistMap = new Map<string, WatchlistFilm>();
  for (const row of watchlistRows) {
    const title = (row['Name'] ?? '').trim();
    if (!title) {
      continue;
    }
    const year = parseYear(row['Year']);
    const uri = (row['Letterboxd URI'] ?? '').trim();
    const dateAdded = (row['Date'] ?? '').trim();
    const key = buildCanonicalKey(title, year, uri);
    if (!watchlistMap.has(key)) {
      watchlistMap.set(key, {
        key,
        title,
        year,
        uri,
        dateAdded,
      });
    }
    if (extractEmbeddedMetadata(row, key, embeddedMetadata)) {
      embeddedMetadataCount += 1;
    }
  }

  const profileRow = profileRows[0] ?? {};
  const favoriteUris = (profileRow['Favorite Films'] ?? '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  const favoriteFilms: FavoriteFilm[] = favoriteUris
    .map((uri) => {
      const matched = uriToFilm.get(uri.toLowerCase());
      if (matched) {
        return {
          key: matched.key,
          title: matched.title,
          year: matched.year,
          uri: matched.uri,
        };
      }
      return {
        key: uri.toLowerCase(),
        title: uri.replace(/^https?:\/\/(www\.)?/, ''),
        year: null,
        uri,
      };
    })
    .slice(0, 4);

  const profile: UserProfile = {
    username: (profileRow['Username'] ?? '').trim(),
    givenName: (profileRow['Given Name'] ?? '').trim(),
    familyName: (profileRow['Family Name'] ?? '').trim(),
    dateJoined: (profileRow['Date Joined'] ?? '').trim(),
    location: (profileRow['Location'] ?? '').trim(),
    website: (profileRow['Website'] ?? '').trim(),
    bio: (profileRow['Bio'] ?? '').trim(),
    pronoun: (profileRow['Pronoun'] ?? '').trim(),
    favoriteUris,
    favoriteFilms,
  };

  const watched = Array.from(watchedMap.values());
  const watchlist = Array.from(watchlistMap.values());
  const availableYears = Array.from(yearsSet).sort((a, b) => b - a);

  if (watched.length === 0 && diary.length === 0 && watchlist.length === 0) {
    throw new IngestionError('NO_VALID_FILES');
  }

  const dataset: BoxdLensDataset = {
    version: 1,
    schemaVersion: CURRENT_DATASET_SCHEMA_VERSION,
    importedAt: new Date().toISOString(),
    isDemo: false,
    profile,
    watched,
    diary,
    reviews,
    watchlist,
    lists,
    social: {
      likedFilmsCount: likedKeys.size,
      likedReviewsCount: seenLikedReviews.size,
      likedListsCount: seenLikedLists.size,
      commentsCount: seenComments.size,
      listsCount: lists.length,
    },
    availableYears,
  };

  const summary: IngestionSummary = {
    filesProcessed,
    filesIgnored,
    watchedCount: watched.length,
    diaryCount: diary.length,
    ratingsCount: validRatingsCount,
    reviewsCount: reviews.length,
    watchlistCount: watchlist.length,
    likedFilmsCount: dataset.social.likedFilmsCount,
    listsCount: lists.length,
    embeddedMetadataCount,
    warnings,
  };

  return { dataset, embeddedMetadata, summary };
}
