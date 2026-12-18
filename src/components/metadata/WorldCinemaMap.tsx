import { useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { ExternalLink, Heart, X } from 'lucide-react';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlasRaw from 'world-atlas/countries-110m.json';
import { interpolate } from '../../i18n/formatters';
import { useI18n } from '../../i18n/I18nContext';
import type { CountryStat } from '../../analytics/metadataMetrics';
import type { MetadataCache, WatchedFilm } from '../../types/letterboxd';

interface WorldCinemaMapProps {
  countriesByNumericId: Record<string, CountryStat>;
  filmsByNumericId: Record<string, WatchedFilm[]>;
  metadataCache: MetadataCache;
  selectedNumericId: string | null;
  onSelectCountry: (numericId: string | null) => void;
}

interface WorldFeature {
  type: 'Feature';
  id?: string | number;
  properties?: { name?: string };
  geometry: GeoPermissibleObjects;
}

export interface ProjectedCountry {
  id: string;
  renderKey: string;
  fallbackName: string;
  path: string;
}

interface RenderedCountry {
  id: string;
  renderKey: string;
  name: string;
  path: string;
  stat: CountryStat | null;
}

const WIDTH = 960;
const HEIGHT = 480;

export function buildWorldCountryPaths(): ProjectedCountry[] {
  const topology = worldAtlasRaw as unknown as Topology<{
    countries: GeometryCollection<{ name?: string }>;
  }>;
  const rawCollection = feature(topology, topology.objects.countries) as unknown as {
    type: 'FeatureCollection';
    features: WorldFeature[];
  };

  const inhabitedFeatures = rawCollection.features.filter((item) => {
    const rawId =
      item.id != null && String(item.id).trim() !== '' ? String(item.id).padStart(3, '0') : '';
    return rawId !== '010';
  });

  const fitCollection = {
    type: 'FeatureCollection' as const,
    features: inhabitedFeatures,
  };

  const projection = geoNaturalEarth1().fitExtent(
    [
      [12, 12],
      [948, 468],
    ],
    fitCollection as unknown as GeoPermissibleObjects,
  );
  const pathGenerator = geoPath(projection);

  const projected: ProjectedCountry[] = [];
  for (let idx = 0; idx < inhabitedFeatures.length; idx += 1) {
    const item = inhabitedFeatures[idx];
    const numericId =
      item.id != null && String(item.id).trim() !== '' ? String(item.id).padStart(3, '0') : '';
    const d = pathGenerator(item as unknown as GeoPermissibleObjects);
    if (!d) {
      continue;
    }
    projected.push({
      id: numericId,
      renderKey: numericId || `unmapped-${idx}`,
      fallbackName: item.properties?.name ?? 'Unknown',
      path: d,
    });
  }
  return projected;
}

const PROJECTED_WORLD_COUNTRIES = buildWorldCountryPaths();

function getFillColor(count: number, maxCount: number): string {
  if (count <= 0 || maxCount <= 0) {
    return '#1c232a';
  }
  const ratio = Math.log(count + 1) / Math.log(maxCount + 1);
  if (ratio < 0.25) {
    return '#14492e';
  }
  if (ratio < 0.5) {
    return '#127a40';
  }
  if (ratio < 0.78) {
    return '#0ab14d';
  }
  return '#00e054';
}

export function WorldCinemaMap({
  countriesByNumericId,
  filmsByNumericId,
  metadataCache,
  selectedNumericId,
  onSelectCountry,
}: WorldCinemaMapProps) {
  const { t, formatCount, formatCountryName } = useI18n();
  const [hovered, setHovered] = useState<{
    id: string;
    name: string;
    stat: CountryStat | null;
  } | null>(null);

  const { features, maxCount } = useMemo(() => {
    let highest = 0;
    Object.values(countriesByNumericId).forEach((s) => {
      if (s.count > highest) {
        highest = s.count;
      }
    });

    const rendered: RenderedCountry[] = PROJECTED_WORLD_COUNTRIES.map((item) => {
      const stat = item.id !== '' ? (countriesByNumericId[item.id] ?? null) : null;
      const localizedName = stat
        ? formatCountryName(stat.iso, stat.name)
        : item.fallbackName;
      return {
        id: item.id,
        renderKey: item.renderKey,
        name: localizedName,
        path: item.path,
        stat,
      };
    });

    return { features: rendered, maxCount: highest };
  }, [countriesByNumericId, formatCountryName]);

  const mappedCountryCount = useMemo(
    () => features.filter((item) => Boolean(item.stat)).length,
    [features],
  );

  const selectedStat = selectedNumericId ? countriesByNumericId[selectedNumericId] ?? null : null;
  const selectedFilms = selectedNumericId ? filmsByNumericId[selectedNumericId] ?? [] : [];
  const selectedName = selectedStat
    ? formatCountryName(selectedStat.iso, selectedStat.name)
    : null;

  const active =
    hovered ??
    (selectedStat && selectedName
      ? { id: selectedNumericId!, name: selectedName, stat: selectedStat }
      : null);

  const handleToggleCountry = (country: RenderedCountry) => {
    if (!country.stat || country.stat.count <= 0) {
      return;
    }
    onSelectCountry(selectedNumericId === country.id ? null : country.id);
  };

  return (
    <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-[#eef2f6]">{t.worldMap.title}</h3>
          <p className="text-xs text-[#99aabb] tabular-nums">
            {formatCount(mappedCountryCount, 'country')} {t.worldMap.mappedOfflineSuffix}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-[#99aabb]">
          <span>0</span>
          <span className="w-3 h-3 rounded-sm bg-[#1c232a] border border-[#2c3440]" />
          <span className="w-3 h-3 rounded-sm bg-[#14492e]" />
          <span className="w-3 h-3 rounded-sm bg-[#127a40]" />
          <span className="w-3 h-3 rounded-sm bg-[#0ab14d]" />
          <span className="w-3 h-3 rounded-sm bg-[#00e054]" />
          <span className="tabular-nums">{maxCount}</span>
        </div>
      </div>

      <div className="relative rounded-lg border border-[#2c3440] bg-[#14181c] overflow-hidden">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label={t.worldMap.ariaLabel}
        >
          {features.map((country) => {
            const count = country.stat?.count ?? 0;
            const fill = getFillColor(count, maxCount);
            const isSelected = country.id !== '' && selectedNumericId === country.id;
            return (
              <path
                key={country.renderKey}
                d={country.path}
                fill={fill}
                stroke={isSelected ? '#ff8000' : '#2c3440'}
                strokeWidth={isSelected ? 1.6 : 0.6}
                tabIndex={count > 0 ? 0 : undefined}
                aria-label={`${country.name}: ${formatCount(count, 'film')}`}
                className={`transition-opacity focus:outline-none ${
                  count > 0 ? 'hover:opacity-80 focus:opacity-80 cursor-pointer' : 'cursor-default'
                }`}
                onClick={() => handleToggleCountry(country)}
                onKeyDown={(e) => {
                  if (count > 0 && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handleToggleCountry(country);
                  }
                }}
                onMouseEnter={() =>
                  setHovered({ id: country.id, name: country.name, stat: country.stat })
                }
                onMouseLeave={() => setHovered(null)}
                onFocus={() =>
                  setHovered({ id: country.id, name: country.name, stat: country.stat })
                }
                onBlur={() => setHovered(null)}
              />
            );
          })}
        </svg>
      </div>

      <div className="mt-3 min-h-[30px] rounded-lg border border-[#2c3440]/80 bg-[#14181c] px-3 py-1.5 text-xs flex items-center justify-between gap-2">
        {active ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-[#eef2f6]">
              {active.stat ? formatCountryName(active.stat.iso, active.stat.name) : active.name}
            </span>
            {active.stat ? (
              <>
                <span className="text-[#00e054] font-medium tabular-nums">
                  {formatCount(active.stat.count, 'film')}
                </span>
                <span className="text-[#ff8000] tabular-nums">
                  {t.worldMap.avgRatingLabel}{' '}
                  {active.stat.avgRating !== null ? `${active.stat.avgRating.toFixed(2)} ★` : '—'}
                </span>
              </>
            ) : (
              <span className="text-[#99aabb]">{t.worldMap.zeroFilmsLogged}</span>
            )}
          </div>
        ) : (
          <span className="text-[#99aabb]">{t.worldMap.emptyPrompt}</span>
        )}
      </div>

      {selectedStat && selectedName && selectedFilms.length > 0 && (
        <div className="mt-3 rounded-xl border border-[#2c3440] bg-[#14181c] p-3.5">
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#2c3440]">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-xs sm:text-sm font-semibold text-[#eef2f6] truncate">
                {selectedName}
              </span>
              <span className="rounded bg-[#00e054]/15 px-2 py-0.5 text-[11px] font-semibold text-[#00e054] tabular-nums">
                {formatCount(selectedFilms.length, 'film')}
              </span>
              {selectedStat.avgRating !== null && (
                <span className="text-[11px] font-medium text-[#ff8000] tabular-nums">
                  {selectedStat.avgRating.toFixed(2)} ★
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelectCountry(null)}
              aria-label={t.worldMap.clearSelectionAria}
              className="rounded-lg p-1 text-[#99aabb] hover:bg-[#283038] hover:text-[#eef2f6] transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1">
            {selectedFilms.map((film) => {
              const directors = metadataCache[film.key]?.directors ?? [];
              return (
                <div
                  key={film.key}
                  className="flex items-center justify-between gap-2.5 rounded-lg border border-[#2c3440]/80 bg-[#1f262d] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-[#eef2f6] truncate">{film.title}</span>
                      {film.uri && (
                        <a
                          href={film.uri}
                          target="_blank"
                          rel="noreferrer"
                          title={t.library.openOnLetterboxdTitle}
                          aria-label={interpolate(t.library.openOnLetterboxdAria, {
                            title: film.title,
                          })}
                          className="text-[#99aabb] hover:text-[#40bcf4] shrink-0"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <div className="text-[11px] text-[#99aabb] truncate tabular-nums">
                      {film.year ?? t.common.tba}
                      {directors.length > 0 ? ` · ${directors.join(', ')}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {film.liked && (
                      <Heart className="w-3 h-3 text-[#ff8000] fill-[#ff8000]" />
                    )}
                    {film.rating !== null ? (
                      <span className="rounded bg-[#00e054]/15 px-1.5 py-0.5 text-[11px] font-semibold text-[#00e054] tabular-nums">
                        {film.rating.toFixed(1)} ★
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#99aabb]">—</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
