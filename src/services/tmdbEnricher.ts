import type {
  CountryRef,
  EnrichmentProgress,
  FilmMetadata,
  MetadataCache,
  TmdbErrorCode,
  WatchedFilm,
} from '../types/letterboxd';

export class TmdbApiError extends Error {
  readonly code: TmdbErrorCode;
  readonly status?: number;

  constructor(code: TmdbErrorCode, status?: number) {
    super(code);
    this.name = 'TmdbApiError';
    this.code = code;
    this.status = status;
  }
}

const TMDB_BASE = 'https://api.themoviedb.org/3';
const MAX_CONCURRENCY = 3;
const MAX_RETRIES = 3;

interface TmdbSearchMovie {
  id: number;
  title?: string;
  original_title?: string;
  release_date?: string;
  poster_path?: string | null;
}

interface TmdbSearchResponse {
  results?: TmdbSearchMovie[];
}

interface TmdbMovieDetails {
  id: number;
  runtime?: number | null;
  poster_path?: string | null;
  genres?: Array<{ id: number; name: string }>;
  production_countries?: Array<{ iso_3166_1: string; name: string }>;
  credits?: {
    crew?: Array<{ job: string; name: string }>;
  };
}

export function detectCredentialType(credential: string): 'v4' | 'v3' {
  const trimmed = credential.trim();
  if (trimmed.startsWith('eyJ') || trimmed.split('.').length === 3 || trimmed.length > 60) {
    return 'v4';
  }
  return 'v3';
}

function buildRequest(
  path: string,
  params: Record<string, string>,
  credential: string,
): { url: string; headers: Record<string, string> } {
  const trimmed = credential.trim();
  const mode = detectCredentialType(trimmed);
  const query = new URLSearchParams(params);
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (mode === 'v4') {
    headers.Authorization = `Bearer ${trimmed}`;
  } else {
    query.set('api_key', trimmed);
  }

  return {
    url: `${TMDB_BASE}${path}?${query.toString()}`,
    headers,
  };
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function fetchJsonWithBackoff<T>(
  url: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<T> {
  let attempt = 0;
  while (attempt <= MAX_RETRIES) {
    let response: Response;
    try {
      response = await fetch(url, { headers, signal });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      throw new TmdbApiError('NETWORK_ERROR');
    }
    if (response.ok) {
      return (await response.json()) as T;
    }
    if (response.status === 401 || response.status === 403) {
      throw new TmdbApiError('UNAUTHORIZED', response.status);
    }
    if (response.status === 429 || response.status >= 500) {
      const retryAfterHeader = response.headers.get('Retry-After');
      const retrySeconds = retryAfterHeader ? Number.parseFloat(retryAfterHeader) : Number.NaN;
      const delayMs = !Number.isNaN(retrySeconds)
        ? Math.max(500, retrySeconds * 1000)
        : 600 * Math.pow(2, attempt);
      attempt += 1;
      if (attempt > MAX_RETRIES) {
        throw new TmdbApiError(
          response.status === 429 ? 'RATE_LIMIT' : 'API_ERROR',
          response.status,
        );
      }
      await sleep(delayMs, signal);
      continue;
    }
    throw new TmdbApiError('API_ERROR', response.status);
  }
  throw new TmdbApiError('API_ERROR');
}

function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasTitleOverlap(targetTitle: string, candidateTitle: string): boolean {
  const a = normalizeForMatch(targetTitle);
  const b = normalizeForMatch(candidateTitle);
  if (!a || !b) {
    return false;
  }
  if (a === b || a.includes(b) || b.includes(a)) {
    return true;
  }
  const aTokens = a.split(' ').filter((t) => t.length >= 3);
  const bTokens = new Set(b.split(' ').filter((t) => t.length >= 3));
  if (aTokens.length === 0 || bTokens.size === 0) {
    return false;
  }
  let shared = 0;
  for (const token of aTokens) {
    if (bTokens.has(token)) {
      shared += 1;
    }
  }
  return shared >= Math.max(1, Math.ceil(Math.min(aTokens.length, bTokens.size) * 0.5));
}

function pickBestMatch(results: TmdbSearchMovie[], film: WatchedFilm): TmdbSearchMovie | null {
  if (results.length === 0) {
    return null;
  }
  const targetTitle = film.title.trim().toLowerCase();
  if (film.year !== null) {
    const exactBoth = results.find((item) => {
      const itemYear = item.release_date ? Number.parseInt(item.release_date.slice(0, 4), 10) : null;
      const matchesTitle =
        (item.title ?? '').trim().toLowerCase() === targetTitle ||
        (item.original_title ?? '').trim().toLowerCase() === targetTitle;
      return matchesTitle && itemYear === film.year;
    });
    if (exactBoth) {
      return exactBoth;
    }
    const closeYear = results.find((item) => {
      const itemYear = item.release_date ? Number.parseInt(item.release_date.slice(0, 4), 10) : null;
      if (itemYear === null || Math.abs(itemYear - film.year!) > 1) {
        return false;
      }
      return (
        hasTitleOverlap(film.title, item.title ?? '') ||
        hasTitleOverlap(film.title, item.original_title ?? '')
      );
    });
    if (closeYear) {
      return closeYear;
    }
  }
  return results[0];
}

export async function fetchFilmMetadataFromTmdb(
  film: WatchedFilm,
  credential: string,
  signal: AbortSignal,
): Promise<FilmMetadata | null> {
  const searchParams: Record<string, string> = {
    query: film.title,
    include_adult: 'false',
  };
  if (film.year !== null) {
    searchParams.primary_release_year = String(film.year);
  }

  const searchReq = buildRequest('/search/movie', searchParams, credential);
  let searchRes = await fetchJsonWithBackoff<TmdbSearchResponse>(
    searchReq.url,
    searchReq.headers,
    signal,
  );

  if ((!searchRes.results || searchRes.results.length === 0) && film.year !== null) {
    const fallbackReq = buildRequest(
      '/search/movie',
      { query: film.title, include_adult: 'false' },
      credential,
    );
    searchRes = await fetchJsonWithBackoff<TmdbSearchResponse>(
      fallbackReq.url,
      fallbackReq.headers,
      signal,
    );
  }

  const match = pickBestMatch(searchRes.results ?? [], film);
  if (!match) {
    return null;
  }

  const detailReq = buildRequest(
    `/movie/${match.id}`,
    { append_to_response: 'credits' },
    credential,
  );
  const details = await fetchJsonWithBackoff<TmdbMovieDetails>(
    detailReq.url,
    detailReq.headers,
    signal,
  );

  const directors = Array.from(
    new Set(
      (details.credits?.crew ?? [])
        .filter((member) => member.job === 'Director' && member.name)
        .map((member) => member.name.trim()),
    ),
  );

  const countries: CountryRef[] = (details.production_countries ?? []).map((c) => ({
    iso: c.iso_3166_1.toUpperCase(),
    name: c.name,
  }));

  const genres = (details.genres ?? []).map((g) => g.name).filter(Boolean);

  return {
    tmdbId: details.id,
    directors,
    countries,
    genres,
    runtime: typeof details.runtime === 'number' && details.runtime > 0 ? details.runtime : null,
    posterPath: details.poster_path ?? match.poster_path ?? null,
    source: 'tmdb',
    fetchedAt: new Date().toISOString(),
  };
}

export async function verifyTmdbCredential(
  credential: string,
  externalSignal?: AbortSignal,
): Promise<{ ok: boolean; errorCode: TmdbErrorCode | null }> {
  if (!credential.trim()) {
    return { ok: false, errorCode: 'MISSING_KEY' };
  }
  const controller = new AbortController();
  const signal = externalSignal ?? controller.signal;
  const req = buildRequest('/configuration', {}, credential);
  try {
    await fetchJsonWithBackoff<Record<string, unknown>>(req.url, req.headers, signal);
    return { ok: true, errorCode: null };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    if (err instanceof TmdbApiError) {
      return { ok: false, errorCode: err.code };
    }
    return { ok: false, errorCode: 'API_ERROR' };
  }
}

export function isFilmPendingEnrichment(
  film: WatchedFilm,
  cache: MetadataCache,
): boolean {
  const cached = cache[film.key];
  if (!cached) {
    return true;
  }
  if (cached.notFound) {
    return false;
  }
  return cached.directors.length === 0 && cached.countries.length === 0 && cached.genres.length === 0;
}

export class TmdbEnrichmentQueue {
  private paused = false;
  private cancelled = false;
  private abortController: AbortController | null = null;
  private pauseResolvers: Array<() => void> = [];

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
    const resolvers = this.pauseResolvers.splice(0, this.pauseResolvers.length);
    resolvers.forEach((resolve) => resolve());
  }

  cancel(): void {
    this.cancelled = true;
    this.paused = false;
    this.abortController?.abort();
    const resolvers = this.pauseResolvers.splice(0, this.pauseResolvers.length);
    resolvers.forEach((resolve) => resolve());
  }

  private async waitIfPaused(): Promise<void> {
    if (!this.paused || this.cancelled) {
      return;
    }
    await new Promise<void>((resolve) => {
      this.pauseResolvers.push(resolve);
    });
  }

  async run(
    films: WatchedFilm[],
    existingCache: MetadataCache,
    credential: string,
    onProgress: (progress: EnrichmentProgress) => void,
    onItemEnriched: (key: string, metadata: FilmMetadata) => void,
  ): Promise<void> {
    this.paused = false;
    this.cancelled = false;
    this.abortController = new AbortController();

    const targets = films.filter((film) => isFilmPendingEnrichment(film, existingCache));

    if (!credential.trim()) {
      onProgress({
        status: 'error',
        total: 0,
        completed: 0,
        succeeded: 0,
        failed: 0,
        currentTitle: '',
        errorCode: 'MISSING_KEY',
      });
      return;
    }

    const total = targets.length;
    if (total === 0) {
      onProgress({
        status: 'completed',
        total: 0,
        completed: 0,
        succeeded: 0,
        failed: 0,
        currentTitle: '',
        errorCode: null,
      });
      return;
    }

    let cursor = 0;
    let completed = 0;
    let succeeded = 0;
    let failed = 0;
    let fatalError: TmdbErrorCode | null = null;
    let lastErrorCode: TmdbErrorCode | null = null;

    const emit = (status: EnrichmentProgress['status'], currentTitle: string) => {
      onProgress({
        status,
        total,
        completed,
        succeeded,
        failed,
        currentTitle,
        errorCode: fatalError,
      });
    };

    emit('running', targets[0]?.title ?? '');

    const worker = async () => {
      while (!this.cancelled && !fatalError) {
        await this.waitIfPaused();
        if (this.cancelled || fatalError) {
          break;
        }
        const index = cursor;
        cursor += 1;
        if (index >= total) {
          break;
        }
        const film = targets[index];
        emit(this.paused ? 'paused' : 'running', film.title);

        try {
          const meta = await fetchFilmMetadataFromTmdb(
            film,
            credential,
            this.abortController!.signal,
          );
          if (meta) {
            onItemEnriched(film.key, meta);
            succeeded += 1;
          } else {
            onItemEnriched(film.key, {
              tmdbId: null,
              directors: [],
              countries: [],
              genres: [],
              runtime: null,
              posterPath: null,
              source: 'tmdb',
              notFound: true,
              fetchedAt: new Date().toISOString(),
            });
            failed += 1;
          }
        } catch (err) {
          if (this.cancelled) {
            break;
          }
          const errCode: TmdbErrorCode = err instanceof TmdbApiError ? err.code : 'API_ERROR';
          lastErrorCode = errCode;
          if (errCode === 'UNAUTHORIZED') {
            fatalError = errCode;
            this.abortController?.abort();
            break;
          }
          failed += 1;
        }

        completed += 1;
        emit(this.paused ? 'paused' : 'running', film.title);
      }
    };

    const workers = Array.from({ length: Math.min(MAX_CONCURRENCY, total) }, () => worker());
    await Promise.all(workers);

    if (!fatalError && !this.cancelled && succeeded === 0 && failed === total && lastErrorCode) {
      fatalError = lastErrorCode;
    }

    if (fatalError) {
      emit('error', '');
    } else if (this.cancelled) {
      emit('cancelled', '');
    } else {
      emit('completed', '');
    }
  }
}
