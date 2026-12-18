import { useMemo, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import type { HeatmapDay } from '../../analytics/overviewMetrics';
import type { YearFilter } from '../../types/letterboxd';

interface ActivityHeatmapProps {
  days: HeatmapDay[];
  yearFilter: YearFilter;
}

function getCellColor(count: number): string {
  if (count <= 0) {
    return 'bg-[#14181c] border-[#2c3440]/70';
  }
  if (count === 1) {
    return 'bg-[#00e054]/30 border-[#00e054]/40';
  }
  if (count === 2) {
    return 'bg-[#00e054]/60 border-[#00e054]/70';
  }
  if (count === 3) {
    return 'bg-[#00e054]/85 border-[#00e054]';
  }
  return 'bg-[#00e054] border-[#8fffa8]';
}

export function ActivityHeatmap({ days, yearFilter }: ActivityHeatmapProps) {
  const { t, formatCount, formatMonthShort, formatWeekdayShort } = useI18n();
  const [hovered, setHovered] = useState<HeatmapDay | null>(null);
  const [selected, setSelected] = useState<HeatmapDay | null>(null);
  const active = hovered ?? selected;

  const periodLabel = typeof yearFilter === 'number' ? String(yearFilter) : t.heatmap.last365Days;

  const { weeks, monthByWeek } = useMemo(() => {
    if (days.length === 0) {
      return { weeks: [] as Array<Array<HeatmapDay | null>>, monthByWeek: new Map<number, string>() };
    }

    const padded: Array<HeatmapDay | null> = [];
    const firstWeekday = days[0].weekday;
    for (let i = 0; i < firstWeekday; i += 1) {
      padded.push(null);
    }
    for (const day of days) {
      padded.push(day);
    }
    while (padded.length % 7 !== 0) {
      padded.push(null);
    }

    const cols: Array<Array<HeatmapDay | null>> = [];
    for (let i = 0; i < padded.length; i += 7) {
      cols.push(padded.slice(i, i + 7));
    }

    const monthByWeek = new Map<number, string>();
    let lastMonth = -1;
    let lastLabelIdx = -3;
    cols.forEach((col, weekIdx) => {
      const firstReal = col.find((c) => c !== null);
      if (!firstReal) {
        return;
      }
      const m = Number.parseInt(firstReal.date.slice(5, 7), 10) - 1;
      if (m !== lastMonth) {
        if (weekIdx - lastLabelIdx >= 2) {
          monthByWeek.set(weekIdx, formatMonthShort(m));
          lastLabelIdx = weekIdx;
        }
        lastMonth = m;
      }
    });

    return { weeks: cols, monthByWeek };
  }, [days, formatMonthShort]);

  const activeDaysCount = useMemo(() => days.filter((d) => d.count > 0).length, [days]);
  const gridColsStyle = useMemo(
    () => ({ gridTemplateColumns: `repeat(${Math.max(1, weeks.length)}, minmax(12px, 1fr))` }),
    [weeks.length],
  );

  return (
    <div data-tour="dash-heatmap" className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-[#eef2f6]">
            {t.heatmap.title} ({periodLabel})
          </h2>
          <p className="text-xs text-[#99aabb] mt-0.5 tabular-nums">
            {formatCount(activeDaysCount, 'activeViewingDay')} {t.heatmap.subtitleSuffix}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-[#99aabb]">
          <span>{t.heatmap.less}</span>
          <span className="w-3 h-3 rounded-sm border bg-[#14181c] border-[#2c3440]/70" />
          <span className="w-3 h-3 rounded-sm border bg-[#00e054]/30 border-[#00e054]/40" />
          <span className="w-3 h-3 rounded-sm border bg-[#00e054]/60 border-[#00e054]/70" />
          <span className="w-3 h-3 rounded-sm border bg-[#00e054]/85 border-[#00e054]" />
          <span className="w-3 h-3 rounded-sm border bg-[#00e054] border-[#8fffa8]" />
          <span>{t.heatmap.more}</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="w-full min-w-[720px]">
          <div className="flex items-end gap-1.5 mb-1.5">
            <div className="w-7 shrink-0" />
            <div className="grid gap-[3px] flex-1 text-[10px] text-[#99aabb]" style={gridColsStyle}>
              {weeks.map((_, weekIdx) => (
                <span key={`m-${weekIdx}`} className="overflow-visible whitespace-nowrap leading-none">
                  {monthByWeek.get(weekIdx) ?? ''}
                </span>
              ))}
            </div>
          </div>

          <div className="flex gap-1.5">
            <div className="flex flex-col justify-between text-[10px] text-[#99aabb] pr-1 py-0.5 w-7 shrink-0">
              <span>{formatWeekdayShort(0)}</span>
              <span>{formatWeekdayShort(2)}</span>
              <span>{formatWeekdayShort(4)}</span>
              <span>{formatWeekdayShort(6)}</span>
            </div>
            <div className="grid gap-[3px] flex-1" style={gridColsStyle}>
              {weeks.map((col, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                  {col.map((cell, dIdx) =>
                    cell ? (
                      <button
                        key={cell.date}
                        type="button"
                        onClick={() => setSelected(cell)}
                        onMouseEnter={() => setHovered(cell)}
                        onFocus={() => setHovered(cell)}
                        onMouseLeave={() => setHovered(null)}
                        onBlur={() => setHovered(null)}
                        aria-label={`${cell.date}: ${formatCount(cell.count, 'film')}`}
                        className={`w-full aspect-square rounded-[2px] border transition-transform hover:scale-125 focus:scale-125 focus:outline-none ${getCellColor(cell.count)}`}
                      />
                    ) : (
                      <span key={`empty-${wIdx}-${dIdx}`} className="w-full aspect-square" />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 min-h-[28px] rounded-lg border border-[#2c3440]/80 bg-[#14181c] px-3 py-1.5 text-xs text-[#99aabb] flex items-center justify-between gap-2">
        {active ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-[#eef2f6] tabular-nums">{active.date}</span>
            <span className="text-[#00e054] font-medium tabular-nums">
              {active.count === 0
                ? t.heatmap.noFilmsLogged
                : `${formatCount(active.count, 'film')}:`}
            </span>
            {active.titles.length > 0 && (
              <span className="text-[#eef2f6]">{active.titles.join(', ')}</span>
            )}
          </div>
        ) : (
          <span>{t.heatmap.emptyPrompt}</span>
        )}
      </div>
    </div>
  );
}
