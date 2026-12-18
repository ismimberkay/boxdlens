import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Repeat,
  Search,
} from 'lucide-react';
import { interpolate } from '../../i18n/formatters';
import { useI18n } from '../../i18n/I18nContext';
import type {
  LetterboxdList,
  MetadataCache,
  ReviewEntry,
  WatchedFilm,
  WatchlistFilm,
} from '../../types/letterboxd';

interface LibraryTabProps {
  watched: WatchedFilm[];
  watchlist: WatchlistFilm[];
  reviews: ReviewEntry[];
  lists: LetterboxdList[];
  metadataCache: MetadataCache;
}

type SubTab = 'watched' | 'watchlist' | 'reviews' | 'lists';
type SortField = 'title' | 'year' | 'rating' | 'lastWatchedDate';

const PAGE_SIZE = 50;

export function LibraryTab({
  watched,
  watchlist,
  reviews,
  lists,
  metadataCache,
}: LibraryTabProps) {
  const { t, formatCount, formatDecade, formatCountryName, formatGenreName } = useI18n();
  const [subTab, setSubTab] = useState<SubTab>('watched');
  const [search, setSearch] = useState('');
  const [minRating, setMinRating] = useState<string>('all');
  const [likedOnly, setLikedOnly] = useState(false);
  const [rewatchOnly, setRewatchOnly] = useState(false);
  const [decadeFilter, setDecadeFilter] = useState('all');
  const [directorFilter, setDirectorFilter] = useState('all');
  const [countryFilter, setCountryFilter] = useState('all');
  const [genreFilter, setGenreFilter] = useState('all');
  const [sortField, setSortField] = useState<SortField>('rating');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [watchlistPage, setWatchlistPage] = useState(1);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [expandedLists, setExpandedLists] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (subTab === 'lists' && lists.length === 0) {
      setSubTab('watched');
    }
  }, [subTab, lists.length]);

  const filterOptions = useMemo(() => {
    const decades = new Set<number>();
    const directors = new Set<string>();
    const countryMap = new Map<string, string>();
    const genres = new Set<string>();

    for (const film of watched) {
      if (film.year !== null) {
        decades.add(Math.floor(film.year / 10) * 10);
      }
      const meta = metadataCache[film.key];
      if (meta) {
        meta.directors.forEach((d) => directors.add(d));
        meta.countries.forEach((c) => {
          if (!countryMap.has(c.name)) {
            countryMap.set(c.name, formatCountryName(c.iso, c.name));
          }
        });
        meta.genres.forEach((g) => genres.add(g));
      }
    }

    return {
      decades: Array.from(decades).sort((a, b) => b - a),
      directors: Array.from(directors).sort(),
      countries: Array.from(countryMap.entries()).sort((a, b) => a[1].localeCompare(b[1])),
      genres: Array.from(genres).sort((a, b) =>
        formatGenreName(a).localeCompare(formatGenreName(b)),
      ),
    };
  }, [watched, metadataCache, formatCountryName, formatGenreName]);

  const filteredWatched = useMemo(() => {
    const q = search.trim().toLowerCase();
    const ratingThreshold = minRating === 'all' ? null : Number.parseFloat(minRating);
    const decTarget = decadeFilter === 'all' ? null : Number.parseInt(decadeFilter, 10);

    const list = watched.filter((film) => {
      const meta = metadataCache[film.key];
      if (q) {
        const matchesTitle = film.title.toLowerCase().includes(q);
        const matchesDirector = meta?.directors.some((d) => d.toLowerCase().includes(q)) ?? false;
        if (!matchesTitle && !matchesDirector) {
          return false;
        }
      }
      if (ratingThreshold !== null && (film.rating === null || film.rating < ratingThreshold)) {
        return false;
      }
      if (likedOnly && !film.liked) {
        return false;
      }
      if (rewatchOnly && film.rewatchCount === 0) {
        return false;
      }
      if (decTarget !== null && (film.year === null || Math.floor(film.year / 10) * 10 !== decTarget)) {
        return false;
      }
      if (directorFilter !== 'all' && !(meta?.directors.includes(directorFilter) ?? false)) {
        return false;
      }
      if (countryFilter !== 'all' && !(meta?.countries.some((c) => c.name === countryFilter) ?? false)) {
        return false;
      }
      if (genreFilter !== 'all' && !(meta?.genres.includes(genreFilter) ?? false)) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'title') {
        cmp = a.title.localeCompare(b.title);
      } else if (sortField === 'year') {
        cmp = (a.year ?? 0) - (b.year ?? 0);
      } else if (sortField === 'rating') {
        cmp = (a.rating ?? -1) - (b.rating ?? -1);
      } else {
        cmp = (a.lastWatchedDate ?? a.dateAdded ?? '').localeCompare(
          b.lastWatchedDate ?? b.dateAdded ?? '',
        );
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [
    watched,
    metadataCache,
    search,
    minRating,
    likedOnly,
    rewatchOnly,
    decadeFilter,
    directorFilter,
    countryFilter,
    genreFilter,
    sortField,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredWatched.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedWatched = useMemo(
    () => filteredWatched.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredWatched, safePage],
  );

  const filteredWatchlist = useMemo(() => {
    const q = search.trim().toLowerCase();
    return watchlist.filter(
      (f) =>
        !q ||
        f.title.toLowerCase().includes(q) ||
        String(f.year ?? t.common.tba.toLowerCase()).includes(q),
    );
  }, [watchlist, search, t.common.tba]);

  const watchlistTotalPages = Math.max(1, Math.ceil(filteredWatchlist.length / PAGE_SIZE));
  const safeWatchlistPage = Math.min(watchlistPage, watchlistTotalPages);
  const pagedWatchlist = useMemo(
    () =>
      filteredWatchlist.slice(
        (safeWatchlistPage - 1) * PAGE_SIZE,
        safeWatchlistPage * PAGE_SIZE,
      ),
    [filteredWatchlist, safeWatchlistPage],
  );

  const filteredReviews = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter(
      (r) => !q || r.title.toLowerCase().includes(q) || r.review.toLowerCase().includes(q),
    );
  }, [reviews, search]);

  const reviewsTotalPages = Math.max(1, Math.ceil(filteredReviews.length / PAGE_SIZE));
  const safeReviewsPage = Math.min(reviewsPage, reviewsTotalPages);
  const pagedReviews = useMemo(
    () =>
      filteredReviews.slice((safeReviewsPage - 1) * PAGE_SIZE, safeReviewsPage * PAGE_SIZE),
    [filteredReviews, safeReviewsPage],
  );

  const filteredLists = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return lists;
    }
    return lists.filter(
      (list) =>
        list.name.toLowerCase().includes(q) ||
        list.description.toLowerCase().includes(q) ||
        list.items.some((item) => item.title.toLowerCase().includes(q)),
    );
  }, [lists, search]);

  const searchPlaceholder =
    subTab === 'reviews'
      ? t.library.searchReviews
      : subTab === 'watchlist'
        ? t.library.searchWatchlist
        : subTab === 'lists'
          ? t.library.searchLists
          : t.library.searchWatched;

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'title' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#2c3440] bg-[#1f262d] p-1">
          <button
            type="button"
            onClick={() => {
              setSubTab('watched');
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors tabular-nums ${
              subTab === 'watched'
                ? 'bg-[#00e054] text-[#14181c]'
                : 'text-[#99aabb] hover:text-[#eef2f6]'
            }`}
          >
            {t.library.watchedTab} ({watched.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('watchlist')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors tabular-nums ${
              subTab === 'watchlist'
                ? 'bg-[#00e054] text-[#14181c]'
                : 'text-[#99aabb] hover:text-[#eef2f6]'
            }`}
          >
            {t.library.watchlistTab} ({watchlist.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('reviews')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors tabular-nums ${
              subTab === 'reviews'
                ? 'bg-[#00e054] text-[#14181c]'
                : 'text-[#99aabb] hover:text-[#eef2f6]'
            }`}
          >
            {t.library.reviewsTab} ({reviews.length})
          </button>
          {lists.length > 0 && (
            <button
              type="button"
              onClick={() => setSubTab('lists')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors tabular-nums ${
                subTab === 'lists'
                  ? 'bg-[#00e054] text-[#14181c]'
                  : 'text-[#99aabb] hover:text-[#eef2f6]'
              }`}
            >
              {t.library.listsTab} ({lists.length})
            </button>
          )}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#99aabb] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
              setWatchlistPage(1);
              setReviewsPage(1);
            }}
            placeholder={searchPlaceholder}
            className="w-full rounded-lg border border-[#2c3440] bg-[#1f262d] pl-9 pr-3 py-2 text-xs text-[#eef2f6] placeholder:text-[#99aabb] focus:border-[#40bcf4] focus:outline-none"
          />
        </div>
      </div>

      {subTab === 'watched' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-3.5 flex flex-wrap items-center gap-2.5 text-xs">
            <select
              aria-label={t.library.allRatings}
              value={minRating}
              onChange={(e) => {
                setMinRating(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[#2c3440] bg-[#14181c] px-2.5 py-1.5 text-[#eef2f6] max-w-full"
            >
              <option value="all">{t.library.allRatings}</option>
              <option value="5">{t.library.rating5Only}</option>
              <option value="4.5">{interpolate(t.library.ratingAndUp, { rating: '4.5' })}</option>
              <option value="4">{interpolate(t.library.ratingAndUp, { rating: '4.0' })}</option>
              <option value="3">{interpolate(t.library.ratingAndUp, { rating: '3.0' })}</option>
            </select>

            <select
              aria-label={t.library.allDecades}
              value={decadeFilter}
              onChange={(e) => {
                setDecadeFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-[#2c3440] bg-[#14181c] px-2.5 py-1.5 text-[#eef2f6] max-w-full"
            >
              <option value="all">{t.library.allDecades}</option>
              {filterOptions.decades.map((dec) => (
                <option key={dec} value={String(dec)}>
                  {formatDecade(dec)}
                </option>
              ))}
            </select>

            {filterOptions.directors.length > 0 && (
              <select
                aria-label={t.library.allDirectors}
                value={directorFilter}
                onChange={(e) => {
                  setDirectorFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-[#2c3440] bg-[#14181c] px-2.5 py-1.5 text-[#eef2f6] max-w-[170px]"
              >
                <option value="all">{t.library.allDirectors}</option>
                {filterOptions.directors.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}

            {filterOptions.countries.length > 0 && (
              <select
                aria-label={t.library.allCountries}
                value={countryFilter}
                onChange={(e) => {
                  setCountryFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-[#2c3440] bg-[#14181c] px-2.5 py-1.5 text-[#eef2f6] max-w-[160px]"
              >
                <option value="all">{t.library.allCountries}</option>
                {filterOptions.countries.map(([rawName, localizedName]) => (
                  <option key={rawName} value={rawName}>
                    {localizedName}
                  </option>
                ))}
              </select>
            )}

            {filterOptions.genres.length > 0 && (
              <select
                aria-label={t.library.allGenres}
                value={genreFilter}
                onChange={(e) => {
                  setGenreFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-[#2c3440] bg-[#14181c] px-2.5 py-1.5 text-[#eef2f6] max-w-[150px]"
              >
                <option value="all">{t.library.allGenres}</option>
                {filterOptions.genres.map((g) => (
                  <option key={g} value={g}>
                    {formatGenreName(g)}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => {
                setLikedOnly((v) => !v);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                likedOnly
                  ? 'border-[#ff8000] bg-[#ff8000]/15 text-[#ff8000]'
                  : 'border-[#2c3440] bg-[#14181c] text-[#99aabb]'
              }`}
            >
              <Heart className="w-3.5 h-3.5" />
              {t.library.liked}
            </button>

            <button
              type="button"
              onClick={() => {
                setRewatchOnly((v) => !v);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                rewatchOnly
                  ? 'border-[#40bcf4] bg-[#40bcf4]/15 text-[#40bcf4]'
                  : 'border-[#2c3440] bg-[#14181c] text-[#99aabb]'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              {t.library.rewatched}
            </button>

            <span className="ml-auto text-[#99aabb] tabular-nums">
              {formatCount(filteredWatched.length, 'result')}
            </span>
          </div>

          <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#2c3440] bg-[#14181c] text-[#99aabb]">
                  <tr>
                    <th className="px-4 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('title')}
                        className="inline-flex items-center gap-1 hover:text-[#eef2f6]"
                      >
                        {t.library.colFilm} <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('year')}
                        className="inline-flex items-center gap-1 hover:text-[#eef2f6]"
                      >
                        {t.library.colYear} <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('rating')}
                        className="inline-flex items-center gap-1 hover:text-[#eef2f6]"
                      >
                        {t.library.colRating} <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 font-medium hidden md:table-cell">
                      {t.library.colDirector}
                    </th>
                    <th className="px-3 py-3 font-medium hidden lg:table-cell">
                      {t.library.colCountry}
                    </th>
                    <th className="px-3 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('lastWatchedDate')}
                        className="inline-flex items-center gap-1 hover:text-[#eef2f6] whitespace-nowrap"
                      >
                        {t.library.colLastLogged} <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 font-medium text-right">{t.library.colFlags}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2c3440]/60">
                  {pagedWatched.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-sm text-[#99aabb]">
                        {t.library.noWatchedMatches}
                      </td>
                    </tr>
                  ) : (
                    pagedWatched.map((film) => {
                      const meta = metadataCache[film.key];
                      return (
                        <tr key={film.key} className="hover:bg-[#283038]/70 transition-colors">
                          <td className="px-4 py-2.5 font-medium text-[#eef2f6]">
                            <div className="flex items-center gap-2">
                              <span className="truncate max-w-[200px] sm:max-w-[240px]">
                                {film.title}
                              </span>
                              {film.uri && (
                                <a
                                  href={film.uri}
                                  target="_blank"
                                  rel="noreferrer"
                                  title={t.library.openOnLetterboxdTitle}
                                  className="text-[#99aabb] hover:text-[#40bcf4] shrink-0"
                                  aria-label={interpolate(t.library.openOnLetterboxdAria, {
                                    title: film.title,
                                  })}
                                >
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-[#99aabb] tabular-nums">
                            {film.year ?? t.common.tba}
                          </td>
                          <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">
                            {film.rating !== null ? (
                              <span className="text-[#00e054] font-semibold">
                                {film.rating.toFixed(1)} ★
                              </span>
                            ) : (
                              <span className="text-[#99aabb]">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-[#99aabb] hidden md:table-cell truncate max-w-[180px]">
                            {meta?.directors.join(', ') || '—'}
                          </td>
                          <td className="px-3 py-2.5 text-[#99aabb] hidden lg:table-cell truncate max-w-[140px]">
                            {meta?.countries
                              .map((c) => formatCountryName(c.iso, c.name))
                              .join(', ') || '—'}
                          </td>
                          <td className="px-3 py-2.5 text-[#99aabb] tabular-nums whitespace-nowrap">
                            {film.lastWatchedDate ?? film.dateAdded ?? '—'}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {film.liked && (
                                <Heart className="w-3.5 h-3.5 text-[#ff8000] fill-[#ff8000]" />
                              )}
                              {film.rewatchCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-[#40bcf4] tabular-nums">
                                  <Repeat className="w-3.5 h-3.5" />
                                  {film.rewatchCount}
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="border-t border-[#2c3440] bg-[#14181c] px-4 py-2.5 flex items-center justify-between text-xs text-[#99aabb] tabular-nums">
                <span>
                  {interpolate(t.library.pageOf, { page: safePage, total: totalPages })}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="min-h-[36px] inline-flex items-center gap-1 rounded border border-[#2c3440] bg-[#1f262d] px-2.5 py-1 text-[#eef2f6] disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> {t.common.prev}
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="min-h-[36px] inline-flex items-center gap-1 rounded border border-[#2c3440] bg-[#1f262d] px-2.5 py-1 text-[#eef2f6] disabled:opacity-40"
                  >
                    {t.common.next} <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'watchlist' && (
        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#2c3440] bg-[#14181c] text-[#99aabb]">
                <tr>
                  <th className="px-4 py-3 font-medium">{t.library.colFilm}</th>
                  <th className="px-3 py-3 font-medium whitespace-nowrap">
                    {t.library.colReleaseYear}
                  </th>
                  <th className="px-3 py-3 font-medium whitespace-nowrap">
                    {t.library.colAddedWatchlist}
                  </th>
                  <th className="px-3 py-3 font-medium text-right">{t.library.colLink}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2c3440]/60">
                {pagedWatchlist.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-sm text-[#99aabb]">
                      {t.library.noWatchlistMatches}
                    </td>
                  </tr>
                ) : (
                  pagedWatchlist.map((film) => (
                    <tr key={film.key} className="hover:bg-[#283038]/70">
                      <td className="px-4 py-2.5 font-medium text-[#eef2f6]">{film.title}</td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {film.year !== null ? (
                          <span className="text-[#99aabb]">{film.year}</span>
                        ) : (
                          <span className="rounded bg-[#40bcf4]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#40bcf4]">
                            {t.common.tba}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-[#99aabb] tabular-nums whitespace-nowrap">
                        {film.dateAdded || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {film.uri ? (
                          <a
                            href={film.uri}
                            target="_blank"
                            rel="noreferrer"
                            title={t.library.openOnLetterboxdTitle}
                            aria-label={interpolate(t.library.openOnLetterboxdAria, {
                              title: film.title,
                            })}
                            className="inline-flex items-center gap-1 text-[#40bcf4] hover:underline"
                          >
                            Letterboxd <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {watchlistTotalPages > 1 && (
            <div className="border-t border-[#2c3440] bg-[#14181c] px-4 py-2.5 flex items-center justify-between text-xs text-[#99aabb] tabular-nums">
              <span>
                {interpolate(t.library.pageOf, {
                  page: safeWatchlistPage,
                  total: watchlistTotalPages,
                })}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeWatchlistPage <= 1}
                  onClick={() => setWatchlistPage((p) => Math.max(1, p - 1))}
                  className="min-h-[36px] inline-flex items-center gap-1 rounded border border-[#2c3440] bg-[#1f262d] px-2.5 py-1 text-[#eef2f6] disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> {t.common.prev}
                </button>
                <button
                  type="button"
                  disabled={safeWatchlistPage >= watchlistTotalPages}
                  onClick={() => setWatchlistPage((p) => Math.min(watchlistTotalPages, p + 1))}
                  className="min-h-[36px] inline-flex items-center gap-1 rounded border border-[#2c3440] bg-[#1f262d] px-2.5 py-1 text-[#eef2f6] disabled:opacity-40"
                >
                  {t.common.next} <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'reviews' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pagedReviews.length === 0 ? (
              <div className="md:col-span-2 rounded-xl border border-[#2c3440] bg-[#1f262d] p-8 text-center text-sm text-[#99aabb]">
                {t.library.noReviewMatches}
              </div>
            ) : (
              pagedReviews.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-[#eef2f6]">
                          {item.title}{' '}
                          <span className="text-xs font-normal text-[#99aabb] tabular-nums">
                            {item.year ?? t.common.tba}
                          </span>
                        </h3>
                        <div className="mt-1 flex items-center gap-2 text-xs text-[#99aabb] tabular-nums">
                          <span>
                            {t.library.watchedOnPrefix} {item.watchedDate || item.loggedDate}
                          </span>
                          {item.rewatch && (
                            <span className="inline-flex items-center gap-1 text-[#40bcf4]">
                              <Repeat className="w-3 h-3" /> {t.library.rewatchBadge}
                            </span>
                          )}
                        </div>
                      </div>
                      {item.rating !== null && (
                        <span className="rounded-md bg-[#00e054]/15 px-2.5 py-1 text-xs font-semibold text-[#00e054] tabular-nums shrink-0">
                          {item.rating.toFixed(1)} ★
                        </span>
                      )}
                    </div>
                    <p className="mt-3.5 text-sm text-[#eef2f6]/90 whitespace-pre-line leading-relaxed">
                      {item.review}
                    </p>
                  </div>
                  {item.tags.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-[#2c3440] flex flex-wrap gap-1.5">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-[#14181c] border border-[#2c3440] px-2 py-0.5 text-[11px] text-[#99aabb]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              ))
            )}
          </div>

          {reviewsTotalPages > 1 && (
            <div className="rounded-xl border border-[#2c3440] bg-[#14181c] px-4 py-2.5 flex items-center justify-between text-xs text-[#99aabb] tabular-nums">
              <span>
                {interpolate(t.library.pageOf, {
                  page: safeReviewsPage,
                  total: reviewsTotalPages,
                })}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeReviewsPage <= 1}
                  onClick={() => setReviewsPage((p) => Math.max(1, p - 1))}
                  className="min-h-[36px] inline-flex items-center gap-1 rounded border border-[#2c3440] bg-[#1f262d] px-2.5 py-1 text-[#eef2f6] disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> {t.common.prev}
                </button>
                <button
                  type="button"
                  disabled={safeReviewsPage >= reviewsTotalPages}
                  onClick={() => setReviewsPage((p) => Math.min(reviewsTotalPages, p + 1))}
                  className="min-h-[36px] inline-flex items-center gap-1 rounded border border-[#2c3440] bg-[#1f262d] px-2.5 py-1 text-[#eef2f6] disabled:opacity-40"
                >
                  {t.common.next} <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'lists' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredLists.length === 0 ? (
            <div className="md:col-span-2 rounded-xl border border-[#2c3440] bg-[#1f262d] p-8 text-center text-sm text-[#99aabb]">
              {t.library.noListMatches}
            </div>
          ) : (
            filteredLists.map((list) => {
              const isExpanded = Boolean(expandedLists[list.id]);
              const visibleItems = isExpanded ? list.items : list.items.slice(0, 10);
              const hasMore = list.items.length > 10;
              return (
                <div key={list.id} className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-[#eef2f6]">{list.name}</h3>
                      <div className="text-xs text-[#99aabb] tabular-nums mt-0.5">
                        {formatCount(list.items.length, 'film')} {list.date ? `· ${list.date}` : ''}
                      </div>
                    </div>
                    {list.url && (
                      <a
                        href={list.url}
                        target="_blank"
                        rel="noreferrer"
                        title={t.library.openOnLetterboxdTitle}
                        className="text-xs text-[#40bcf4] hover:underline inline-flex items-center gap-1 shrink-0"
                      >
                        {t.common.open} <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {list.description && (
                    <p className="mt-2 text-xs text-[#99aabb]">{list.description}</p>
                  )}
                  <ol className="mt-3 space-y-1.5 text-xs">
                    {visibleItems.map((item) => (
                      <li
                        key={`${list.id}-${item.position}-${item.filmKey}`}
                        className="flex items-center justify-between rounded bg-[#14181c] px-2.5 py-1.5"
                      >
                        <span className="text-[#eef2f6] truncate">
                          <span className="text-[#99aabb] mr-2 tabular-nums">{item.position}.</span>
                          {item.title}
                        </span>
                        <span className="text-[#99aabb] tabular-nums ml-2">
                          {item.year ?? t.common.tba}
                        </span>
                      </li>
                    ))}
                  </ol>
                  {hasMore && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedLists((prev) => ({ ...prev, [list.id]: !prev[list.id] }))
                      }
                      className="mt-3 w-full rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] py-1.5 text-xs font-medium text-[#40bcf4] transition-colors"
                    >
                      {isExpanded
                        ? t.common.showLess
                        : `${t.library.showAllPrefix} ${formatCount(list.items.length, 'film')}`}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
