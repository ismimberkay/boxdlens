import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Repeat, Tag } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import type { HabitMetrics } from '../../analytics/habitMetrics';
import type { YearFilter } from '../../types/letterboxd';

interface HabitsTabProps {
  metrics: HabitMetrics;
  yearFilter: YearFilter;
}

const TOOLTIP_STYLE = {
  backgroundColor: '#14181c',
  border: '1px solid #2c3440',
  borderRadius: '8px',
  color: '#eef2f6',
  fontSize: '12px',
};

export function HabitsTab({ metrics, yearFilter }: HabitsTabProps) {
  const { locale, t, formatMonthYear, formatWeekdayShort, formatDecade } = useI18n();
  const [monthlyMode, setMonthlyMode] = useState<'stacked' | 'total'>('stacked');
  const totalDiaryLogs = metrics.firstWatchCount + metrics.rewatchCount;
  const firstWatchPct = totalDiaryLogs > 0 ? 100 - metrics.rewatchPercentage : 0;
  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';

  const localizedMonthly = useMemo(
    () =>
      metrics.monthlyVolume.map((pt) => ({
        ...pt,
        month: formatMonthYear(pt.month),
      })),
    [metrics.monthlyVolume, formatMonthYear],
  );

  const localizedWeekdays = useMemo(
    () =>
      metrics.weekdayDistribution.map((pt) => ({
        ...pt,
        day: formatWeekdayShort(pt.day),
      })),
    [metrics.weekdayDistribution, formatWeekdayShort],
  );

  const localizedDecades = useMemo(
    () =>
      metrics.decadeDistribution.map((pt) => ({
        ...pt,
        decade: formatDecade(pt.decade),
      })),
    [metrics.decadeDistribution, formatDecade],
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#eef2f6]">{t.habits.monthlyTitle}</h3>
              <p className="text-xs text-[#99aabb]">
                {metrics.monthlyVolumeCapped
                  ? t.habits.monthlySubtitleCapped
                  : t.habits.monthlySubtitleAll}
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#2c3440] bg-[#14181c] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMonthlyMode('stacked')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  monthlyMode === 'stacked'
                    ? 'bg-[#283038] text-[#eef2f6]'
                    : 'text-[#99aabb] hover:text-[#eef2f6]'
                }`}
              >
                {t.habits.split}
              </button>
              <button
                type="button"
                onClick={() => setMonthlyMode('total')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  monthlyMode === 'total'
                    ? 'bg-[#283038] text-[#eef2f6]'
                    : 'text-[#99aabb] hover:text-[#eef2f6]'
                }`}
              >
                {t.habits.total}
              </button>
            </div>
          </div>

          <div className="h-64">
            {totalDiaryLogs === 0 ? (
              <div className="h-full rounded-lg border border-[#2c3440] bg-[#14181c] p-6 flex items-center justify-center text-center text-xs text-[#99aabb]">
                {t.habits.noMonthlyDiary}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={localizedMonthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2c3440" vertical={false} />
                  <XAxis dataKey="month" stroke="#99aabb" fontSize={11} tickLine={false} />
                  <YAxis stroke="#99aabb" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  {monthlyMode === 'stacked' ? (
                    <>
                      <Bar dataKey="firstWatch" name={t.habits.firstWatch} stackId="a" fill="#00e054" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="rewatch" name={t.habits.rewatch} stackId="a" fill="#40bcf4" radius={[4, 4, 0, 0]} />
                    </>
                  ) : (
                    <Bar dataKey="total" name={t.habits.totalLogs} fill="#00e054" radius={[4, 4, 0, 0]} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-[#eef2f6]">
                {t.habits.firstWatchVsRewatch}
              </h3>
              <Repeat className="w-4 h-4 text-[#40bcf4]" />
            </div>

            <div className="space-y-4">
              <div className="h-4 w-full rounded-full bg-[#14181c] overflow-hidden flex border border-[#2c3440]">
                <div
                  style={{ width: `${firstWatchPct}%` }}
                  className="bg-[#00e054] h-full transition-all"
                />
                <div
                  style={{ width: `${metrics.rewatchPercentage}%` }}
                  className="bg-[#40bcf4] h-full transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-[#2c3440] bg-[#14181c] p-3">
                  <div className="text-xs text-[#99aabb]">{t.habits.firstWatch}</div>
                  <div className="mt-1 text-xl font-bold text-[#00e054] tabular-nums">
                    {metrics.firstWatchCount.toLocaleString(numLocale)}
                  </div>
                  <div className="text-[11px] text-[#99aabb] tabular-nums">
                    {firstWatchPct.toFixed(1)}%
                  </div>
                </div>
                <div className="rounded-lg border border-[#2c3440] bg-[#14181c] p-3">
                  <div className="text-xs text-[#99aabb]">{t.habits.rewatch}</div>
                  <div className="mt-1 text-xl font-bold text-[#40bcf4] tabular-nums">
                    {metrics.rewatchCount.toLocaleString(numLocale)}
                  </div>
                  <div className="text-[11px] text-[#99aabb] tabular-nums">
                    {metrics.rewatchPercentage.toFixed(1)}%
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#2c3440]">
            <h4 className="text-xs font-semibold text-[#eef2f6] mb-3">{t.habits.dayOfWeekPace}</h4>
            <div className="h-32">
              {totalDiaryLogs === 0 ? (
                <div className="h-full rounded-lg border border-[#2c3440] bg-[#14181c] p-4 flex items-center justify-center text-center text-xs text-[#99aabb]">
                  {t.habits.noWeekdayDiary}
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={localizedWeekdays}>
                    <XAxis dataKey="day" stroke="#99aabb" fontSize={10} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="count" name={t.habits.logs} fill="#ff8000" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#eef2f6]">
                {t.habits.ratingDistribution}
              </h3>
              <p className="text-xs text-[#99aabb]">{t.habits.ratingSubtitle}</p>
            </div>
            <div className="flex items-center gap-3 text-xs tabular-nums">
              <span className="rounded-md border border-[#2c3440] bg-[#14181c] px-2.5 py-1 text-[#eef2f6]">
                {t.habits.mean}{' '}
                <strong className="text-[#00e054]">
                  {metrics.meanRating !== null ? metrics.meanRating.toFixed(2) : '—'}
                </strong>
              </span>
              <span className="rounded-md border border-[#2c3440] bg-[#14181c] px-2.5 py-1 text-[#eef2f6]">
                {t.habits.median}{' '}
                <strong className="text-[#ff8000]">
                  {metrics.medianRating !== null ? metrics.medianRating.toFixed(1) : '—'}
                </strong>
              </span>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.ratingDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2c3440" vertical={false} />
                <XAxis dataKey="rating" stroke="#99aabb" fontSize={11} tickLine={false} />
                <YAxis stroke="#99aabb" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar
                  dataKey="count"
                  name={yearFilter === 'all' ? t.habits.films : t.habits.logs}
                  fill="#00e054"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#eef2f6]">{t.habits.decadeDistribution}</h3>
            <p className="text-xs text-[#99aabb]">{t.habits.decadeSubtitle}</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={localizedDecades}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2c3440" vertical={false} />
                <XAxis dataKey="decade" stroke="#99aabb" fontSize={11} tickLine={false} />
                <YAxis stroke="#99aabb" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" name={t.habits.films} fill="#40bcf4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-[#eef2f6]">{t.habits.topDiaryTags}</h3>
            <p className="text-xs text-[#99aabb]">{t.habits.topTagsSubtitle}</p>
          </div>
          <Tag className="w-4 h-4 text-[#00e054]" />
        </div>
        {metrics.topTags.length === 0 ? (
          <div className="rounded-lg border border-[#2c3440] bg-[#14181c] p-6 text-center text-xs text-[#99aabb]">
            {t.habits.noTagsEmpty}
          </div>
        ) : (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.topTags} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2c3440" horizontal={false} />
                <XAxis type="number" stroke="#99aabb" fontSize={11} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="tag"
                  stroke="#eef2f6"
                  fontSize={11}
                  width={90}
                  tickLine={false}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" name={t.habits.logs} fill="#ff8000" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
