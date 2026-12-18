import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import worldAtlasRaw from 'world-atlas/countries-110m.json';
import { filterDatasetByYear } from '../analytics/filters';
import { computeMetadataMetrics } from '../analytics/metadataMetrics';
import { computeOverviewMetrics } from '../analytics/overviewMetrics';
import { buildWorldCountryPaths } from '../components/metadata/WorldCinemaMap';
import {
  clampTourStep,
  computePopoverLayout,
  ProductTour,
} from '../components/onboarding/ProductTour';
import { en } from '../i18n/en';
import {
  formatCompactDateRange,
  formatCount,
  formatCountryName,
  formatDecade,
  formatGenreName,
  formatMonthYear,
  resolveBackupError,
  resolveIngestionError,
  resolveStorageError,
  resolveTmdbError,
} from '../i18n/formatters';
import { I18nProvider } from '../i18n/I18nContext';
import { tr } from '../i18n/tr';
import { iso2ToNumericId } from '../services/countryCodes';
import { createDemoData } from '../services/demoData';
import { IngestionError, ingestLetterboxdFiles } from '../services/ingestion';
import {
  BackupParseError,
  CURRENT_DATASET_SCHEMA_VERSION,
  hasSeenTutorial,
  loadDataset,
  loadLocale,
  markTutorialSeen,
  parseBackupFile,
  saveLocale,
  STORAGE_KEYS,
} from '../services/storage';
import { verifyTmdbCredential } from '../services/tmdbEnricher';
import type { MetadataCache, WatchedFilm } from '../types/letterboxd';

function makeCsvFile(name: string, content: string): File {
  return new File([content], name, { type: 'text/csv' });
}

async function makeZipFile(entries: Record<string, string>, zipName = 'export.zip'): Promise<File> {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(entries)) {
    zip.file(path, content);
  }
  const bytes = await zip.generateAsync({ type: 'uint8array' });
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new File([buffer], zipName, { type: 'application/zip' });
}

describe('Letterboxd ingestion', () => {
  it('does not inflate watched count from unwatched liked films while counting social likes', async () => {
    const zipFile = await makeZipFile({
      'watched.csv': [
        'Date,Name,Year,Letterboxd URI',
        '2025-01-10,Interstellar,2014,https://boxd.it/4VZ8',
        '2025-01-11,Parasite,2019,https://boxd.it/hG62',
      ].join('\n'),
      'likes/films.csv': [
        'Date,Name,Year,Letterboxd URI',
        '2025-01-10,Interstellar,2014,https://boxd.it/4VZ8',
        '2025-07-01,The First Gokturk,,https://boxd.it/jjUE',
      ].join('\n'),
      'watchlist.csv': [
        'Date,Name,Year,Letterboxd URI',
        '2025-07-01,The First Gokturk,,https://boxd.it/jjUE',
      ].join('\n'),
    });

    const result = await ingestLetterboxdFiles([zipFile]);
    expect(result.dataset.watched).toHaveLength(2);
    expect(result.dataset.watched.find((f) => f.title === 'The First Gokturk')).toBeUndefined();
    expect(result.dataset.watched.find((f) => f.title === 'Interstellar')?.liked).toBe(true);
    expect(result.dataset.social.likedFilmsCount).toBe(2);
    expect(result.dataset.watchlist).toHaveLength(1);
  });

  it('matches canonical keys identically for yearless films across diary and watched', async () => {
    const diaryCsv = makeCsvFile(
      'diary.csv',
      [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
        '2026-03-01,Untitled Mystery Film,,https://boxd.it/diary123,4.0,,,2026-03-01',
      ].join('\n'),
    );

    const result = await ingestLetterboxdFiles([diaryCsv]);
    expect(result.dataset.watched).toHaveLength(1);
    expect(result.dataset.diary).toHaveLength(1);
    expect(result.dataset.diary[0].filmKey).toBe(result.dataset.watched[0].key);

    const filtered2026 = filterDatasetByYear(result.dataset, 2026);
    expect(filtered2026.activeFilms).toHaveLength(1);
    expect(filtered2026.activeFilms[0].title).toBe('Untitled Mystery Film');
  });

  it('falls back empty Watched Date to Date and uses diary rating only when ratings.csv is absent', async () => {
    const diaryOnly = makeCsvFile(
      'diary.csv',
      [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
        '2025-05-12,Arrival,2016,https://boxd.it/d1,4.5,,,',
      ].join('\n'),
    );

    const standalone = await ingestLetterboxdFiles([diaryOnly]);
    expect(standalone.dataset.diary[0].watchedDate).toBe('2025-05-12');
    expect(standalone.dataset.watched[0].rating).toBe(4.5);

    const ratingsCsv = makeCsvFile(
      'ratings.csv',
      [
        'Date,Name,Year,Letterboxd URI,Rating',
        '2025-06-01,Arrival,2016,https://boxd.it/film1,5.0',
      ].join('\n'),
    );

    const withRatings = await ingestLetterboxdFiles([ratingsCsv, diaryOnly]);
    expect(withRatings.dataset.watched[0].rating).toBe(5.0);
    expect(withRatings.dataset.diary[0].rating).toBe(4.5);
  });

  it('ignores deleted/, orphaned/, 0-row CSVs, and OS duplicate filenames', async () => {
    const zipFile = await makeZipFile({
      'watched.csv': [
        'Date,Name,Year,Letterboxd URI',
        '2025-01-01,Stalker,1979,https://boxd.it/29zs',
      ].join('\n'),
      'diary.csv': [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
        '2025-02-01,Stalker,1979,https://boxd.it/log1,5.0,,,2025-02-01',
      ].join('\n'),
      'diary (1).csv': [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
        '2025-02-02,Fake Duplicate,2020,https://boxd.it/log2,1.0,,,2025-02-02',
      ].join('\n'),
      'deleted/diary.csv': [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
        '2025-02-03,Deleted Film,2021,https://boxd.it/log3,2.0,,,2025-02-03',
      ].join('\n'),
      'orphaned/reviews.csv': [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date',
        '2025-02-04,Orphaned Film,2022,https://boxd.it/log4,3.0,,Should be ignored,,2025-02-04',
      ].join('\n'),
      'likes/lists.csv': 'Date,Content\n',
    });

    const result = await ingestLetterboxdFiles([zipFile]);
    expect(result.dataset.watched).toHaveLength(1);
    expect(result.dataset.diary).toHaveLength(1);
    expect(result.dataset.reviews).toHaveLength(0);
    expect(result.dataset.lists).toHaveLength(0);
    expect(result.dataset.social.listsCount).toBe(0);
  });

  it('parses RFC 4180 multiline quoted reviews and comments accurately', async () => {
    const zipFile = await makeZipFile({
      'watched.csv': 'Date,Name,Year,Letterboxd URI\r\n2025-01-01,Dune,2021,https://boxd.it/f1\r\n',
      'reviews.csv':
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date\r\n' +
        '2025-01-01,Dune,2021,https://boxd.it/r1,4.5,,"Line one\r\n\r\nLine two with ""quotes""",,2025-01-01\r\n',
      'comments.csv':
        'Date,Content,Comment\r\n' +
        '2025-01-02,https://boxd.it/c1,"First line\r\nSecond line"\r\n',
    });

    const result = await ingestLetterboxdFiles([zipFile]);
    expect(result.dataset.reviews).toHaveLength(1);
    expect(result.dataset.reviews[0].review).toContain('Line one');
    expect(result.dataset.reviews[0].review).toContain('Line two with "quotes"');
    expect(result.dataset.social.commentsCount).toBe(1);
  });

  it('resolves profile Favorite Films URIs against watched.csv', async () => {
    const zipFile = await makeZipFile({
      'watched.csv': [
        'Date,Name,Year,Letterboxd URI',
        '2024-01-01,2001: A Space Odyssey,1968,https://boxd.it/2bf0',
        '2024-01-02,Interstellar,2014,https://boxd.it/4VZ8',
      ].join('\n'),
      'profile.csv': [
        'Date Joined,Username,Given Name,Family Name,Email Address,Location,Website,Bio,Pronoun,Favorite Films',
        '2022-05-01,cinephile,Jane,Doe,,Istanbul,,Film fan,she/her,"https://boxd.it/2bf0, https://boxd.it/4VZ8"',
      ].join('\n'),
    });

    const result = await ingestLetterboxdFiles([zipFile]);
    expect(result.dataset.profile.favoriteFilms).toHaveLength(2);
    expect(result.dataset.profile.favoriteFilms[0].title).toBe('2001: A Space Odyssey');
    expect(result.dataset.profile.favoriteFilms[1].title).toBe('Interstellar');
  });
});

describe('Analytics metrics and country codes', () => {
  it('computes uniqueDiaryFilmsCount separately from totalWatchedCatalog', async () => {
    const zipFile = await makeZipFile({
      'watched.csv': [
        'Date,Name,Year,Letterboxd URI',
        '2025-01-01,Film A,2020,https://boxd.it/a',
        '2025-01-02,Film B,2021,https://boxd.it/b',
        '2025-01-03,Film C,2022,https://boxd.it/c',
        '2025-01-04,Film D,2023,https://boxd.it/d',
      ].join('\n'),
      'diary.csv': [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
        '2025-03-01,Film A,2020,https://boxd.it/d1,4.0,,,2025-03-01',
        '2025-03-05,Film A,2020,https://boxd.it/d2,4.5,Yes,,2025-03-05',
        '2025-03-10,Film B,2021,https://boxd.it/d3,3.5,,,2025-03-10',
      ].join('\n'),
    });

    const { dataset } = await ingestLetterboxdFiles([zipFile]);
    const filteredAll = filterDatasetByYear(dataset, 'all');
    const overview = computeOverviewMetrics(filteredAll, 0, {});

    expect(overview.totalWatchedCatalog).toBe(4);
    expect(overview.diaryLogsCount).toBe(3);
    expect(overview.uniqueDiaryFilmsCount).toBe(2);
  });

  it('weights merged numeric-ID country average ratings by rated film count', () => {
    const films: WatchedFilm[] = [
      {
        key: 'cn1::2020',
        title: 'CN Unrated 1',
        year: 2020,
        uri: '',
        dateAdded: '',
        rating: null,
        liked: false,
        rewatchCount: 0,
        watchCount: 1,
        lastWatchedDate: null,
        tags: [],
      },
      {
        key: 'cn2::2020',
        title: 'CN Unrated 2',
        year: 2020,
        uri: '',
        dateAdded: '',
        rating: null,
        liked: false,
        rewatchCount: 0,
        watchCount: 1,
        lastWatchedDate: null,
        tags: [],
      },
      {
        key: 'cn3::2020',
        title: 'CN Rated',
        year: 2020,
        uri: '',
        dateAdded: '',
        rating: 5.0,
        liked: false,
        rewatchCount: 0,
        watchCount: 1,
        lastWatchedDate: null,
        tags: [],
      },
      {
        key: 'hk1::2000',
        title: 'HK Rated 1',
        year: 2000,
        uri: '',
        dateAdded: '',
        rating: 3.0,
        liked: false,
        rewatchCount: 0,
        watchCount: 1,
        lastWatchedDate: null,
        tags: [],
      },
      {
        key: 'hk2::1994',
        title: 'HK Rated 2',
        year: 1994,
        uri: '',
        dateAdded: '',
        rating: 3.0,
        liked: false,
        rewatchCount: 0,
        watchCount: 1,
        lastWatchedDate: null,
        tags: [],
      },
    ];

    const cache: MetadataCache = {
      'cn1::2020': { tmdbId: 1, directors: [], countries: [{ iso: 'CN', name: 'China' }], genres: [], runtime: 100, posterPath: null },
      'cn2::2020': { tmdbId: 2, directors: [], countries: [{ iso: 'CN', name: 'China' }], genres: [], runtime: 100, posterPath: null },
      'cn3::2020': { tmdbId: 3, directors: [], countries: [{ iso: 'CN', name: 'China' }], genres: [], runtime: 100, posterPath: null },
      'hk1::2000': { tmdbId: 4, directors: [], countries: [{ iso: 'HK', name: 'Hong Kong' }], genres: [], runtime: 100, posterPath: null },
      'hk2::1994': { tmdbId: 5, directors: [], countries: [{ iso: 'HK', name: 'Hong Kong' }], genres: [], runtime: 100, posterPath: null },
    };

    const metrics = computeMetadataMetrics(films, cache);
    expect(metrics.countriesByNumericId['156'].count).toBe(5);
    expect(metrics.countriesByNumericId['156'].avgRating).toBeCloseTo((5.0 + 3.0 + 3.0) / 3, 5);
    expect(metrics.filmsByNumericId['156']).toHaveLength(5);
    expect(metrics.filmsByNumericId['156'][0].title).toBe('CN Rated');
  });

  it('maps major TMDB alpha-2 country codes to valid world-atlas numeric IDs', () => {
    const atlas = worldAtlasRaw as unknown as {
      objects: { countries: { geometries: Array<{ id?: string | number }> } };
    };
    const validIds = new Set(
      atlas.objects.countries.geometries.map((g) => String(g.id ?? '').padStart(3, '0')),
    );

    const majorIsoCodes = ['US', 'GB', 'FR', 'JP', 'KR', 'TR', 'DE', 'IT'];
    for (const iso of majorIsoCodes) {
      const numericId = iso2ToNumericId(iso);
      expect(numericId).not.toBeNull();
      expect(validIds.has(numericId!)).toBe(true);
    }
  });

  it('deduplicates yearless films appearing in both watched.csv and diary.csv', async () => {
    const zipFile = await makeZipFile({
      'watched.csv': [
        'Date,Name,Year,Letterboxd URI',
        '2026-01-10,Untitled Mystery Film,,https://boxd.it/film999',
      ].join('\n'),
      'diary.csv': [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
        '2026-03-01,Untitled Mystery Film,,https://boxd.it/diary123,4.0,,,2026-03-01',
      ].join('\n'),
    });

    const result = await ingestLetterboxdFiles([zipFile]);
    expect(result.dataset.watched).toHaveLength(1);
    expect(result.dataset.diary).toHaveLength(1);
    expect(result.dataset.diary[0].filmKey).toBe(result.dataset.watched[0].key);
    expect(result.dataset.watched[0].watchCount).toBe(1);
  });

  it('deduplicates overlapping diary, review, and comment rows across uploads', async () => {
    const zipFile = await makeZipFile({
      'watched.csv': [
        'Date,Name,Year,Letterboxd URI',
        '2025-01-01,Arrival,2016,https://boxd.it/a1',
      ].join('\n'),
      'diary.csv': [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
        '2025-04-01,Arrival,2016,https://boxd.it/d1,5.0,,,2025-04-01',
      ].join('\n'),
      'reviews.csv': [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date',
        '2025-04-01,Arrival,2016,https://boxd.it/r1,5.0,,Masterpiece,,2025-04-01',
      ].join('\n'),
      'comments.csv': [
        'Date,Content,Comment',
        '2025-04-02,https://boxd.it/c1,Great review',
      ].join('\n'),
    });

    const looseDiary = makeCsvFile(
      'diary.csv',
      [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
        '2025-04-01,Arrival,2016,https://boxd.it/d1,5.0,,,2025-04-01',
      ].join('\n'),
    );
    const looseReviews = makeCsvFile(
      'reviews.csv',
      [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date',
        '2025-04-01,Arrival,2016,https://boxd.it/r1,5.0,,Masterpiece,,2025-04-01',
      ].join('\n'),
    );
    const looseComments = makeCsvFile(
      'comments.csv',
      [
        'Date,Content,Comment',
        '2025-04-02,https://boxd.it/c1,Great review',
      ].join('\n'),
    );

    const result = await ingestLetterboxdFiles([zipFile, looseDiary, looseReviews, looseComments]);
    expect(result.dataset.diary).toHaveLength(1);
    expect(result.dataset.reviews).toHaveLength(1);
    expect(result.dataset.social.commentsCount).toBe(1);
    expect(result.dataset.watched[0].watchCount).toBe(1);
  });

  it('rejects malformed backup JSON in parseBackupFile and ignores corrupted localStorage in loadDataset', () => {
    expect(() => parseBackupFile('{"dataset":{}}')).toThrow();

    const store = new Map<string, string>();
    store.set(STORAGE_KEYS.DATA, '{"broken":true}');
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
          removeItem: (k: string) => store.delete(k),
        },
      },
    });
    try {
      expect(loadDataset()).toBeNull();
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: originalWindow,
      });
    }
  });

  it('uses period diary ratings for topRatedFilms and likedAvgRating in year-filtered overview', async () => {
    const zipFile = await makeZipFile({
      'watched.csv': [
        'Date,Name,Year,Letterboxd URI',
        '2025-01-01,Film A,2020,https://boxd.it/fa',
      ].join('\n'),
      'ratings.csv': [
        'Date,Name,Year,Letterboxd URI,Rating',
        '2026-01-01,Film A,2020,https://boxd.it/fa,5.0',
      ].join('\n'),
      'likes/films.csv': [
        'Date,Name,Year,Letterboxd URI',
        '2025-02-01,Film A,2020,https://boxd.it/fa',
      ].join('\n'),
      'diary.csv': [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
        '2025-02-01,Film A,2020,https://boxd.it/d1,3.0,,,2025-02-01',
        '2026-01-01,Film A,2020,https://boxd.it/d2,5.0,Yes,,2026-01-01',
      ].join('\n'),
    });

    const { dataset } = await ingestLetterboxdFiles([zipFile]);
    const filtered2025 = filterDatasetByYear(dataset, 2025);
    const overview2025 = computeOverviewMetrics(filtered2025, 0, {});

    expect(overview2025.averageRating).toBe(3.0);
    expect(overview2025.likedAvgRating).toBe(3.0);
    expect(overview2025.topRatedFilms[0]?.rating).toBe(3.0);
  });

  it('skips empty rating rows in ratings.csv without creating watched entries', async () => {
    const zipFile = await makeZipFile({
      'watched.csv': [
        'Date,Name,Year,Letterboxd URI',
        '2025-01-01,Valid Film,2020,https://boxd.it/vf',
      ].join('\n'),
      'ratings.csv': [
        'Date,Name,Year,Letterboxd URI,Rating',
        '2025-01-01,Valid Film,2020,https://boxd.it/vf,4.0',
        '2025-01-02,Empty Rating Film,2021,https://boxd.it/er,',
      ].join('\n'),
    });

    const result = await ingestLetterboxdFiles([zipFile]);
    expect(result.dataset.watched).toHaveLength(1);
    expect(result.summary.ratingsCount).toBe(1);
  });
});

describe('First-visit tutorial persistence and steps', () => {
  it('persists tutorial seen flag in localStorage and falls back safely on storage errors', () => {
    const store = new Map<string, string>();
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
          removeItem: (k: string) => store.delete(k),
        },
      },
    });
    try {
      expect(hasSeenTutorial()).toBe(false);
      markTutorialSeen();
      expect(store.get(STORAGE_KEYS.TUTORIAL_SEEN)).toBe('1');
      expect(hasSeenTutorial()).toBe(true);
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: originalWindow,
      });
    }

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: () => {
            throw new Error('Blocked');
          },
          setItem: () => {
            throw new Error('Blocked');
          },
        },
      },
    });
    try {
      expect(hasSeenTutorial()).toBe(false);
      expect(() => markTutorialSeen()).not.toThrow();
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: originalWindow,
      });
    }
  });

  it('defines 5-step landing and dashboard tours, clamps bounds, computes safe layouts, and renders accessible markup', () => {
    expect(en.tour.landingSteps).toHaveLength(5);
    expect(en.tour.dashboardSteps).toHaveLength(5);
    expect(tr.tour.landingSteps).toHaveLength(5);
    expect(tr.tour.dashboardSteps).toHaveLength(5);

    expect(clampTourStep(-2, 5)).toBe(0);
    expect(clampTourStep(0, 5)).toBe(0);
    expect(clampTourStep(4, 5)).toBe(4);
    expect(clampTourStep(9, 5)).toBe(4);

    const fallbackLayout = computePopoverLayout(null, 1280, 800, 360, 200);
    expect(fallbackLayout.placement).toBe('center');
    expect(fallbackLayout.left).toBeGreaterThanOrEqual(12);

    const desktopBelow = computePopoverLayout(
      { top: 40, left: 400, width: 200, height: 40, right: 600, bottom: 80 },
      1280,
      800,
      360,
      200,
    );
    expect(desktopBelow.placement).toBe('bottom');
    expect(desktopBelow.top).toBeGreaterThan(80);

    const mobilePinned = computePopoverLayout(
      { top: 80, left: 12, width: 336, height: 640, right: 348, bottom: 720 },
      360,
      800,
      336,
      200,
    );
    expect(mobilePinned.placement).toBe('pinned-bottom');
    expect(mobilePinned.left).toBeGreaterThanOrEqual(12);
    expect(mobilePinned.left + mobilePinned.width).toBeLessThanOrEqual(360);

    const landingHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        null,
        createElement(ProductTour, {
          mode: 'landing',
          onClose: () => undefined,
          onExploreDemoAndTour: () => undefined,
        }),
      ),
    );
    expect(landingHtml).toContain('role="dialog"');
    expect(landingHtml).toContain('aria-modal="true"');
    expect(landingHtml).toContain('1 / 5');
    expect(landingHtml).toContain('Your Cinema Story, Ready to Share');
    expect(en.tour.landingSteps[0].target).toBe('landing-hero');
    expect(tr.tour.landingSteps[0].target).toBe('landing-hero');
    expect(en.tour.dashboardSteps.map((s) => s.target)).toEqual([
      'dash-year-filter',
      'dash-share',
      'dash-tabs',
      'dash-heatmap',
      'dash-settings',
    ]);
    expect(tr.tour.dashboardSteps.map((s) => s.target)).toEqual([
      'dash-year-filter',
      'dash-share',
      'dash-tabs',
      'dash-heatmap',
      'dash-settings',
    ]);

    const dashboardHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        null,
        createElement(ProductTour, {
          mode: 'dashboard',
          onClose: () => undefined,
        }),
      ),
    );
    expect(dashboardHtml).toContain('Filter by Year or All Time');
    expect(dashboardHtml).toContain('1 / 5');
  });
});

function getMaxHorizontalDrawJump(svgPath: string): number {
  const tokenRegex = /([MLZ])|(-?\d+(?:\.\d+)?)/g;
  let cmd = '';
  let prevX: number | null = null;
  let maxJump = 0;
  let match: RegExpExecArray | null;
  const nums: number[] = [];

  const flush = () => {
    if (cmd === 'M' && nums.length >= 2) {
      prevX = nums[0];
    } else if (cmd === 'L' && nums.length >= 2) {
      for (let i = 0; i + 1 < nums.length; i += 2) {
        const nextX = nums[i];
        if (prevX !== null) {
          maxJump = Math.max(maxJump, Math.abs(nextX - prevX));
        }
        prevX = nextX;
      }
    } else if (cmd === 'Z') {
      prevX = null;
    }
    nums.length = 0;
  };

  while ((match = tokenRegex.exec(svgPath)) !== null) {
    if (match[1]) {
      flush();
      cmd = match[1];
    } else if (match[2]) {
      nums.push(Number.parseFloat(match[2]));
    }
  }
  flush();
  return maxJump;
}

describe('WorldCinemaMap projection and Demo Mode links', () => {
  it('projects Russia (643), US (840), and Fiji (242) with zero antimeridian wraparound artifacts and excludes Antarctica', () => {
    const projected = buildWorldCountryPaths();
    expect(projected.find((c) => c.id === '010')).toBeUndefined();

    for (const id of ['643', '840', '242']) {
      const country = projected.find((c) => c.id === id);
      expect(country).toBeDefined();
      expect(country!.path.length).toBeGreaterThan(20);
      expect(getMaxHorizontalDrawJump(country!.path)).toBeLessThan(400);
    }
  });

  it('generates working Letterboxd search URLs in Demo Mode with zero broken boxd.it/demo links', () => {
    const { dataset } = createDemoData();
    expect(dataset.watched.length).toBeGreaterThan(100);
    for (const film of dataset.watched) {
      expect(film.uri).not.toContain('boxd.it/demo');
      expect(film.uri).toMatch(/^https:\/\/letterboxd\.com\/search\/films\//);
    }
    for (const entry of dataset.diary) {
      expect(entry.uri).not.toContain('boxd.it/demo');
      expect(entry.uri).toMatch(/^https:\/\/letterboxd\.com\/search\/films\//);
    }
    for (const item of dataset.watchlist) {
      expect(item.uri).not.toContain('boxd.it/wl');
      expect(item.uri).toMatch(/^https:\/\/letterboxd\.com\/search\/films\//);
    }
    for (const list of dataset.lists) {
      expect(list.url).toMatch(/^https:\/\/letterboxd\.com\/search\/lists\//);
    }
  });
});

function collectKeysAndStrings(
  obj: unknown,
  prefix = '',
): { keys: string[]; emptyStrings: string[] } {
  const keys: string[] = [];
  const emptyStrings: string[] = [];
  if (typeof obj === 'string') {
    if (obj.trim().length === 0) {
      emptyStrings.push(prefix);
    }
    return { keys, emptyStrings };
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      const child = collectKeysAndStrings(item, `${prefix}[${idx}]`);
      keys.push(...child.keys);
      emptyStrings.push(...child.emptyStrings);
    });
    return { keys, emptyStrings };
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      const path = prefix ? `${prefix}.${k}` : k;
      keys.push(path);
      const child = collectKeysAndStrings(v, path);
      keys.push(...child.keys);
      emptyStrings.push(...child.emptyStrings);
    }
  }
  return { keys, emptyStrings };
}

describe('Bilingual i18n (EN & TR)', () => {
  it('maintains 100% key parity between en and tr with zero empty strings', () => {
    const enScan = collectKeysAndStrings(en);
    const trScan = collectKeysAndStrings(tr);
    expect(enScan.keys.sort()).toEqual(trScan.keys.sort());
    expect(enScan.emptyStrings).toEqual([]);
    expect(trScan.emptyStrings).toEqual([]);

    const landingAndTourBlob = JSON.stringify({
      enLanding: en.landing,
      trLanding: tr.landing,
      enTour: en.tour,
      trTour: tr.tour,
    }).toLowerCase();
    for (const forbidden of [
      'localstorage',
      '100% client-side',
      'zero backend',
      'browser-only',
      'istemci taraflı',
      'sunucu yok',
    ]) {
      expect(landingAndTourBlob).not.toContain(forbidden);
    }
  });

  it('formats counts with English pluralization and Turkish non-pluralized nouns', () => {
    expect(formatCount('en', 1, 'film')).toBe('1 film');
    expect(formatCount('en', 2, 'film')).toBe('2 films');
    expect(formatCount('en', 12, 'day')).toBe('12 days');

    expect(formatCount('tr', 1, 'film')).toBe('1 film');
    expect(formatCount('tr', 2, 'film')).toBe('2 film');
    expect(formatCount('tr', 12, 'day')).toBe('12 gün');
    expect(formatCount('tr', 5, 'list')).toBe('5 liste');
  });

  it('formats Turkish decades, genres, months, and country names accurately', () => {
    expect(formatDecade('en', '1990s')).toBe('1990s');
    expect(formatDecade('tr', '1990s')).toBe("1990'lar");
    expect(formatDecade('tr', '2010s')).toBe("2010'ler");
    expect(formatDecade('tr', 1960)).toBe("1960'lar");
    expect(formatDecade('tr', 2020)).toBe("2020'ler");

    expect(formatGenreName('en', 'Science Fiction')).toBe('Science Fiction');
    expect(formatGenreName('tr', 'Science Fiction')).toBe('Bilim Kurgu');
    expect(formatGenreName('tr', 'Thriller')).toBe('Gerilim');
    expect(formatMonthYear('tr', 'Jul 2025')).toBe('Tem 2025');

    const trGermany = formatCountryName('tr', 'DE', 'Germany');
    expect(trGermany).toBe('Almanya');
    const enGermany = formatCountryName('en', 'DE', 'Germany');
    expect(enGermany).toBe('Germany');
  });

  it('formats compact streak date ranges across same-month, cross-month, and cross-year in en and tr', () => {
    expect(formatCompactDateRange('2025-08-23', '2025-08-30', 'en')).toBe('Aug 23–30, 2025');
    expect(formatCompactDateRange('2025-08-23', '2025-08-30', 'tr')).toBe('23–30 Ağu 2025');

    expect(formatCompactDateRange('2025-08-23', '2025-09-03', 'en')).toBe('Aug 23 – Sep 3, 2025');
    expect(formatCompactDateRange('2025-08-23', '2025-09-03', 'tr')).toBe('23 Ağu – 3 Eyl 2025');

    expect(formatCompactDateRange('2025-12-28', '2026-01-04', 'en')).toBe(
      'Dec 28, 2025 – Jan 4, 2026',
    );
    expect(formatCompactDateRange('2025-12-28', '2026-01-04', 'tr')).toBe(
      '28 Ara 2025 – 4 Oca 2026',
    );
  });

  it('migrates v1 persisted datasets to v2 by removing stale unwatched liked-only watchlist entries', () => {
    const staleV1Dataset = {
      version: 1,
      importedAt: '2026-01-01T00:00:00.000Z',
      profile: {
        username: 'manci0',
        givenName: '',
        familyName: '',
        dateJoined: '2024-01-07',
        location: '',
        website: '',
        bio: '',
        pronoun: '',
        favoriteUris: [],
        favoriteFilms: [],
      },
      watched: [
        {
          key: 'interstellar::2014',
          title: 'Interstellar',
          year: 2014,
          uri: 'https://boxd.it/4VZ8',
          dateAdded: '2024-01-10',
          rating: 4.5,
          liked: true,
          rewatchCount: 0,
          watchCount: 1,
          lastWatchedDate: '2025-01-10',
          tags: [],
        },
        {
          key: 'the first gokturk::unknown',
          title: 'The First Gokturk',
          year: null,
          uri: 'https://boxd.it/jjUE',
          dateAdded: '2025-07-01',
          rating: null,
          liked: true,
          rewatchCount: 0,
          watchCount: 0,
          lastWatchedDate: null,
          tags: [],
        },
      ],
      diary: [
        {
          id: 'd1',
          filmKey: 'interstellar::2014',
          title: 'Interstellar',
          year: 2014,
          uri: 'https://boxd.it/4VZ8',
          loggedDate: '2025-01-10',
          watchedDate: '2025-01-10',
          rating: 4.5,
          rewatch: false,
          tags: [],
        },
      ],
      reviews: [],
      watchlist: [
        {
          key: 'the first gokturk::unknown',
          title: 'The First Gokturk',
          year: null,
          uri: 'https://boxd.it/jjUE',
          dateAdded: '2025-07-01',
        },
      ],
      lists: [],
      social: {
        likedFilmsCount: 2,
        likedReviewsCount: 0,
        likedListsCount: 0,
        commentsCount: 0,
        listsCount: 0,
      },
      availableYears: [2025],
    };

    const store = new Map<string, string>();
    store.set(STORAGE_KEYS.DATA, JSON.stringify(staleV1Dataset));
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
          removeItem: (k: string) => store.delete(k),
        },
      },
    });
    try {
      const migrated = loadDataset();
      expect(migrated).not.toBeNull();
      expect(migrated?.schemaVersion).toBe(CURRENT_DATASET_SCHEMA_VERSION);
      expect(migrated?.watched).toHaveLength(1);
      expect(migrated?.watched[0].title).toBe('Interstellar');
      expect(migrated?.social.likedFilmsCount).toBe(2);
      const persisted = JSON.parse(store.get(STORAGE_KEYS.DATA) ?? '{}');
      expect(persisted.schemaVersion).toBe(CURRENT_DATASET_SCHEMA_VERSION);
      expect(persisted.watched).toHaveLength(1);
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: originalWindow,
      });
    }
  });

  it('persists locale in localStorage and falls back to navigator.language', () => {
    const store = new Map<string, string>();
    const originalWindow = globalThis.window;
    const originalNavigator = globalThis.navigator;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
          removeItem: (k: string) => store.delete(k),
        },
      },
    });
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { language: 'tr-TR' },
    });
    try {
      expect(loadLocale()).toBe('tr');
      saveLocale('en');
      expect(store.get(STORAGE_KEYS.LOCALE)).toBe('en');
      expect(loadLocale()).toBe('en');

      store.delete(STORAGE_KEYS.LOCALE);
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: { language: 'en-US' },
      });
      expect(loadLocale()).toBe('en');
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: originalWindow,
      });
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: originalNavigator,
      });
    }
  });

  it('maps structured storage, backup, ingestion, and TMDB error codes to localized EN and TR copy', async () => {
    expect(resolveStorageError(en, 'QUOTA_EXCEEDED')).toBe(en.storageBanner.quotaExceeded);
    expect(resolveStorageError(tr, 'QUOTA_EXCEEDED')).toBe(tr.storageBanner.quotaExceeded);
    expect(resolveStorageError(en, 'SAVE_ERROR')).toBe(en.storageBanner.saveError);
    expect(resolveStorageError(tr, 'SAVE_ERROR')).toBe(tr.storageBanner.saveError);

    try {
      parseBackupFile('not-json');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(BackupParseError);
      const code = (err as BackupParseError).code;
      expect(code).toBe('INVALID_BACKUP_FORMAT');
      expect(resolveBackupError(en, code)).toBe(en.storageBanner.invalidBackupFormat);
      expect(resolveBackupError(tr, code)).toBe(tr.storageBanner.invalidBackupFormat);
    }

    try {
      parseBackupFile('{}');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(BackupParseError);
      const code = (err as BackupParseError).code;
      expect(code).toBe('EMPTY_BACKUP_DATA');
      expect(resolveBackupError(en, code)).toBe(en.storageBanner.emptyBackupData);
      expect(resolveBackupError(tr, code)).toBe(tr.storageBanner.emptyBackupData);
    }

    try {
      parseBackupFile('{"dataset":{}}');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(BackupParseError);
      const code = (err as BackupParseError).code;
      expect(code).toBe('INVALID_DATASET');
      expect(resolveBackupError(en, code)).toBe(en.storageBanner.invalidDataset);
      expect(resolveBackupError(tr, code)).toBe(tr.storageBanner.invalidDataset);
    }

    try {
      parseBackupFile('{"metadataCache":[]}');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(BackupParseError);
      const code = (err as BackupParseError).code;
      expect(code).toBe('INVALID_METADATA_CACHE');
      expect(resolveBackupError(en, code)).toBe(en.storageBanner.invalidMetadataCache);
      expect(resolveBackupError(tr, code)).toBe(tr.storageBanner.invalidMetadataCache);
    }

    expect(resolveBackupError(en, 'IMPORT_FAILED')).toBe(en.settings.importFailed);
    expect(resolveBackupError(tr, 'IMPORT_FAILED')).toBe(tr.settings.importFailed);

    try {
      await ingestLetterboxdFiles([makeCsvFile('notes.txt', 'hello')]);
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(IngestionError);
      const code = (err as IngestionError).code;
      expect(code).toBe('NO_VALID_FILES');
      expect(resolveIngestionError(en, code)).toBe(en.uploadModal.noValidFiles);
      expect(resolveIngestionError(tr, code)).toBe(tr.uploadModal.noValidFiles);
    }

    expect(resolveIngestionError(en, 'PARSE_ERROR')).toBe(en.uploadModal.parseError);
    expect(resolveIngestionError(tr, 'PARSE_ERROR')).toBe(tr.uploadModal.parseError);

    const missingRes = await verifyTmdbCredential('   ');
    expect(missingRes).toEqual({ ok: false, errorCode: 'MISSING_KEY' });

    expect(resolveTmdbError(en, 'MISSING_KEY')).toBe(en.tmdbErrors.missingKey);
    expect(resolveTmdbError(tr, 'MISSING_KEY')).toBe(tr.tmdbErrors.missingKey);
    expect(resolveTmdbError(en, 'UNAUTHORIZED')).toBe(en.tmdbErrors.unauthorized);
    expect(resolveTmdbError(tr, 'UNAUTHORIZED')).toBe(tr.tmdbErrors.unauthorized);
    expect(resolveTmdbError(en, 'RATE_LIMIT')).toBe(en.tmdbErrors.rateLimit);
    expect(resolveTmdbError(tr, 'RATE_LIMIT')).toBe(tr.tmdbErrors.rateLimit);
    expect(resolveTmdbError(en, 'NETWORK_ERROR')).toBe(en.tmdbErrors.networkError);
    expect(resolveTmdbError(tr, 'NETWORK_ERROR')).toBe(tr.tmdbErrors.networkError);
    expect(resolveTmdbError(en, 'API_ERROR')).toBe(en.tmdbErrors.apiError);
    expect(resolveTmdbError(tr, 'API_ERROR')).toBe(tr.tmdbErrors.apiError);
  });
});

describe('QA regression fixes', () => {
  it('assigns strictly unique renderKey to every projected country and never emits 000 IDs', () => {
    const projected = buildWorldCountryPaths();
    expect(projected.length).toBeGreaterThan(150);

    const renderKeys = new Set<string>();
    for (const country of projected) {
      expect(country.id).not.toBe('000');
      expect(country.renderKey.length).toBeGreaterThan(0);
      expect(renderKeys.has(country.renderKey)).toBe(false);
      renderKeys.add(country.renderKey);
    }
  });

  it('preserves film.liked when uploading diary.csv + likes/films.csv without watched.csv', async () => {
    const zipFile = await makeZipFile({
      'diary.csv': [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
        '2025-04-10,Stalker,1979,https://boxd.it/log-stalker,5.0,,,2025-04-10',
      ].join('\n'),
      'likes/films.csv': [
        'Date,Name,Year,Letterboxd URI',
        '2025-04-10,Stalker,1979,https://boxd.it/29zs',
        '2025-05-01,Unreleased Hyped Film,,https://boxd.it/unrel',
      ].join('\n'),
    });

    const result = await ingestLetterboxdFiles([zipFile]);
    expect(result.dataset.watched).toHaveLength(1);
    expect(result.dataset.watched[0].title).toBe('Stalker');
    expect(result.dataset.watched[0].liked).toBe(true);
    expect(result.dataset.social.likedFilmsCount).toBe(2);
  });

  it('applies period-scoped diary ratings to activeFilms so metadataMetrics matches the selected year', async () => {
    const zipFile = await makeZipFile({
      'watched.csv': [
        'Date,Name,Year,Letterboxd URI',
        '2025-01-01,Arrival,2016,https://boxd.it/arr',
      ].join('\n'),
      'ratings.csv': [
        'Date,Name,Year,Letterboxd URI,Rating',
        '2026-02-01,Arrival,2016,https://boxd.it/arr,5.0',
      ].join('\n'),
      'diary.csv': [
        'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
        '2025-03-15,Arrival,2016,https://boxd.it/d1,3.5,,,2025-03-15',
        '2026-02-01,Arrival,2016,https://boxd.it/d2,5.0,Yes,,2026-02-01',
      ].join('\n'),
    });

    const { dataset } = await ingestLetterboxdFiles([zipFile]);
    const cache: MetadataCache = {
      [dataset.watched[0].key]: {
        tmdbId: 329865,
        directors: ['Denis Villeneuve'],
        countries: [{ iso: 'US', name: 'United States' }],
        genres: ['Science Fiction'],
        runtime: 116,
        posterPath: null,
      },
    };

    const filtered2025 = filterDatasetByYear(dataset, 2025);
    expect(filtered2025.activeFilms[0].rating).toBe(3.5);
    expect(dataset.watched[0].rating).toBe(5.0);

    const meta2025 = computeMetadataMetrics(filtered2025.activeFilms, cache);
    expect(meta2025.mostWatchedDirectors[0]?.avgRating).toBe(3.5);
    expect(meta2025.countries[0]?.avgRating).toBe(3.5);
    expect(meta2025.genres[0]?.avgRating).toBe(3.5);
  });

  it('deduplicates lists/*.csv and likes/lists.csv across overlapping uploads', async () => {
    const listCsvContent = [
      'Letterboxd list export v7',
      'Date,Name,Tags,URL,Description',
      '2025-06-01,Favorites,top,https://boxd.it/list1,My favorite films',
      '',
      'Position,Name,Year,URL,Description',
      '1,Stalker,1979,https://boxd.it/29zs,',
    ].join('\n');

    const likedListsContent = [
      'Date,Content',
      '2025-06-02,https://boxd.it/liked-list-1',
    ].join('\n');

    const zipFile = await makeZipFile({
      'watched.csv': 'Date,Name,Year,Letterboxd URI\n2025-01-01,Stalker,1979,https://boxd.it/29zs\n',
      'lists/favorites.csv': listCsvContent,
      'likes/lists.csv': likedListsContent,
    });

    const looseList = makeCsvFile('favorites.csv', listCsvContent);
    const looseLikedLists = makeCsvFile('lists.csv', likedListsContent);

    const result = await ingestLetterboxdFiles([zipFile, looseList, looseLikedLists]);
    expect(result.dataset.lists).toHaveLength(1);
    expect(result.dataset.social.listsCount).toBe(1);
    expect(result.dataset.social.likedListsCount).toBe(1);
  });
});
