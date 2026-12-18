export interface CountryRef {
  iso: string;
  name: string;
}

export interface FilmMetadata {
  tmdbId: number | null;
  directors: string[];
  countries: CountryRef[];
  genres: string[];
  runtime: number | null;
  posterPath: string | null;
  source?: 'tmdb' | 'csv' | 'demo';
  notFound?: boolean;
  fetchedAt?: string;
}

export type MetadataCache = Record<string, FilmMetadata>;

export interface WatchedFilm {
  key: string;
  title: string;
  year: number | null;
  uri: string;
  dateAdded: string;
  rating: number | null;
  liked: boolean;
  rewatchCount: number;
  watchCount: number;
  lastWatchedDate: string | null;
  tags: string[];
}

export interface DiaryEntry {
  id: string;
  filmKey: string;
  title: string;
  year: number | null;
  uri: string;
  loggedDate: string;
  watchedDate: string;
  rating: number | null;
  rewatch: boolean;
  tags: string[];
}

export interface ReviewEntry {
  id: string;
  filmKey: string;
  title: string;
  year: number | null;
  uri: string;
  loggedDate: string;
  watchedDate: string;
  rating: number | null;
  rewatch: boolean;
  review: string;
  tags: string[];
}

export interface WatchlistFilm {
  key: string;
  title: string;
  year: number | null;
  uri: string;
  dateAdded: string;
}

export interface FavoriteFilm {
  key: string;
  title: string;
  year: number | null;
  uri: string;
}

export interface UserProfile {
  username: string;
  givenName: string;
  familyName: string;
  dateJoined: string;
  location: string;
  website: string;
  bio: string;
  pronoun: string;
  favoriteUris: string[];
  favoriteFilms: FavoriteFilm[];
}

export interface LetterboxdListItem {
  position: number;
  filmKey: string;
  title: string;
  year: number | null;
  uri: string;
  description: string;
}

export interface LetterboxdList {
  id: string;
  name: string;
  date: string;
  tags: string[];
  url: string;
  description: string;
  items: LetterboxdListItem[];
}

export interface SocialStats {
  likedFilmsCount: number;
  likedReviewsCount: number;
  likedListsCount: number;
  commentsCount: number;
  listsCount: number;
}

export interface BoxdLensDataset {
  version: number;
  schemaVersion?: number;
  importedAt: string;
  isDemo?: boolean;
  profile: UserProfile;
  watched: WatchedFilm[];
  diary: DiaryEntry[];
  reviews: ReviewEntry[];
  watchlist: WatchlistFilm[];
  lists: LetterboxdList[];
  social: SocialStats;
  availableYears: number[];
}

export interface UserSettings {
  tmdbCredential: string;
  defaultMinDirectorFilms: number;
}

export interface IngestionSummary {
  filesProcessed: number;
  filesIgnored: number;
  watchedCount: number;
  diaryCount: number;
  ratingsCount: number;
  reviewsCount: number;
  watchlistCount: number;
  likedFilmsCount: number;
  listsCount: number;
  embeddedMetadataCount: number;
  warnings: string[];
}

export interface IngestionResult {
  dataset: BoxdLensDataset;
  embeddedMetadata: MetadataCache;
  summary: IngestionSummary;
}

export type YearFilter = 'all' | number;

export type DashboardTab = 'overview' | 'habits' | 'metadata' | 'library';

export type StorageErrorCode = 'QUOTA_EXCEEDED' | 'SAVE_ERROR';

export type BackupErrorCode =
  | 'INVALID_BACKUP_FORMAT'
  | 'EMPTY_BACKUP_DATA'
  | 'INVALID_DATASET'
  | 'INVALID_METADATA_CACHE';

export type IngestionErrorCode = 'NO_VALID_FILES' | 'PARSE_ERROR';

export type TmdbErrorCode =
  | 'MISSING_KEY'
  | 'UNAUTHORIZED'
  | 'RATE_LIMIT'
  | 'NETWORK_ERROR'
  | 'API_ERROR';

export type EnrichmentStatus = 'idle' | 'running' | 'paused' | 'completed' | 'cancelled' | 'error';

export interface EnrichmentProgress {
  status: EnrichmentStatus;
  total: number;
  completed: number;
  succeeded: number;
  failed: number;
  currentTitle: string;
  errorCode: TmdbErrorCode | null;
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  dataset: BoxdLensDataset | null;
  metadataCache: MetadataCache;
  settings: UserSettings;
}
