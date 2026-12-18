import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Heart,
  HelpCircle,
  List,
  MessageSquare,
  Settings,
  Share2,
  Star,
  Upload,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import type { BoxdLensDataset, DashboardTab, YearFilter } from '../../types/letterboxd';

interface TopHeaderProps {
  dataset: BoxdLensDataset;
  yearFilter: YearFilter;
  onYearChange: (year: YearFilter) => void;
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
  onOpenUpload: () => void;
  onOpenShare: () => void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  onGoHome: () => void;
}

export function TopHeader({
  dataset,
  yearFilter,
  onYearChange,
  activeTab,
  onTabChange,
  onOpenUpload,
  onOpenShare,
  onOpenSettings,
  onOpenGuide,
  onGoHome,
}: TopHeaderProps) {
  const { locale, t, formatCount } = useI18n();
  const { profile, social, availableYears } = dataset;
  const trimmedUsername = profile.username.trim();
  const displayUsername =
    trimmedUsername && trimmedUsername !== 'Letterboxd Member'
      ? `@${trimmedUsername}`
      : t.common.memberFallback;
  const navRef = useRef<HTMLElement | null>(null);
  const [showTabFade, setShowTabFade] = useState(false);

  const tabs: Array<{ id: DashboardTab; label: string; shortLabel: string }> = [
    { id: 'overview', label: t.tabs.overview, shortLabel: t.tabsShort.overview },
    { id: 'habits', label: t.tabs.habits, shortLabel: t.tabsShort.habits },
    { id: 'metadata', label: t.tabs.metadata, shortLabel: t.tabsShort.metadata },
    { id: 'library', label: t.tabs.library, shortLabel: t.tabsShort.library },
  ];

  const updateTabFade = useCallback(() => {
    const el = navRef.current;
    if (!el) {
      return;
    }
    const remaining = el.scrollWidth - el.clientWidth - el.scrollLeft;
    setShowTabFade(remaining > 4);
  }, []);

  useEffect(() => {
    updateTabFade();
    const el = navRef.current;
    if (!el) {
      return;
    }
    el.addEventListener('scroll', updateTabFade, { passive: true });
    window.addEventListener('resize', updateTabFade);
    return () => {
      el.removeEventListener('scroll', updateTabFade);
      window.removeEventListener('resize', updateTabFade);
    };
  }, [updateTabFade, locale]);

  return (
    <header className="sticky top-0 z-30 border-b border-[#2c3440] bg-[#14181c]/95 backdrop-blur">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6">
        <div className="py-2 lg:py-3 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-1.5">
          <button
            type="button"
            onClick={onGoHome}
            aria-label={t.header.backToHome}
            title={t.header.backToHome}
            className="group order-1 flex items-center gap-2 shrink-0 cursor-pointer rounded-lg px-1.5 -mx-1.5 py-1 hover:opacity-90 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00e054]"
          >
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff8000]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#00e054]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#40bcf4]" />
            </div>
            <span className="text-sm sm:text-base font-bold tracking-tight text-[#eef2f6] group-hover:text-[#00e054] transition-colors">
              BoxdLens
            </span>
          </button>

          <div className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 min-w-0 lg:border-l lg:border-[#2c3440] lg:pl-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] sm:text-xs text-[#99aabb] tabular-nums">
              <span className="font-semibold text-xs sm:text-sm text-[#eef2f6] truncate max-w-[140px] sm:max-w-none">
                {displayUsername}
              </span>
              {profile.dateJoined && (
                <span className="hidden sm:inline text-[#99aabb] shrink-0">
                  {t.common.since} {profile.dateJoined.slice(0, 4)}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Heart className="w-3 h-3 text-[#ff8000]" />
                {formatCount(social.likedFilmsCount, 'film')}
              </span>
              <span className="inline-flex items-center gap-1">
                <Star className="w-3 h-3 text-[#00e054]" />
                {formatCount(social.likedReviewsCount, 'revLike')}
              </span>
              <span className="inline-flex items-center gap-1">
                <MessageSquare className="w-3 h-3 text-[#40bcf4]" />
                {formatCount(social.commentsCount, 'comment')}
              </span>
              <span className="inline-flex items-center gap-1">
                <List className="w-3 h-3 text-[#99aabb]" />
                {formatCount(social.listsCount, 'list')}
              </span>
            </div>
          </div>

          <div className="order-4 lg:order-3 w-full lg:w-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              data-tour="dash-year-filter"
              className="flex-1 lg:flex-none min-h-[38px] lg:min-h-0 inline-flex items-center gap-1.5 rounded-lg border border-[#2c3440] bg-[#1f262d] px-2 py-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-[#40bcf4] shrink-0" />
              <select
                aria-label={t.header.filterByYearAria}
                value={yearFilter === 'all' ? 'all' : String(yearFilter)}
                onChange={(e) => {
                  const val = e.target.value;
                  onYearChange(val === 'all' ? 'all' : Number.parseInt(val, 10));
                }}
                className="w-full lg:w-auto bg-transparent text-xs font-semibold text-[#eef2f6] focus:outline-none cursor-pointer tabular-nums"
              >
                <option value="all" className="bg-[#1f262d] text-[#eef2f6]">
                  {t.common.allTime}
                </option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)} className="bg-[#1f262d] text-[#eef2f6]">
                    {y} {t.common.diarySuffix}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onOpenUpload}
              className="min-h-[38px] lg:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2c3440] bg-[#1f262d] hover:bg-[#283038] px-2.5 py-1.5 text-xs font-medium text-[#eef2f6] transition-colors shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-[#00e054]" />
              <span>{t.common.upload}</span>
            </button>

            <button
              data-tour="dash-share"
              type="button"
              onClick={onOpenShare}
              className="min-h-[38px] lg:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#00e054] hover:bg-[#00c84b] px-2.5 py-1.5 text-xs font-semibold text-[#14181c] transition-colors shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{t.common.shareCard}</span>
            </button>
          </div>

          <div className="order-2 lg:order-4 flex items-center gap-1.5 shrink-0">
            <button
              data-tour="dash-settings"
              type="button"
              onClick={onOpenSettings}
              aria-label={t.common.settingsAndBackup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c3440] bg-[#1f262d] hover:bg-[#283038] px-2 py-1.5 text-xs font-medium text-[#eef2f6] transition-colors"
            >
              <Settings className="w-3.5 h-3.5 text-[#99aabb]" />
              <span className="hidden xl:inline">{t.common.settings}</span>
            </button>

            <button
              type="button"
              onClick={onOpenGuide}
              aria-label={t.common.openGuide}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c3440] bg-[#1f262d] hover:bg-[#283038] px-2 py-1.5 text-xs font-medium text-[#eef2f6] transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#40bcf4]" />
              <span className="hidden xl:inline">{t.common.guide}</span>
            </button>

            <LanguageSwitcher compact />
          </div>
        </div>

        {profile.favoriteFilms.length > 0 && (
          <div className="pb-1.5 flex items-center gap-1.5 overflow-x-auto flex-nowrap md:flex-wrap no-scrollbar">
            <span className="text-[11px] font-medium text-[#99aabb] mr-0.5 shrink-0">
              {t.common.favorites}
            </span>
            {profile.favoriteFilms.map((fav) => (
              <span
                key={fav.key}
                className="inline-flex items-center gap-1 rounded-md border border-[#2c3440] bg-[#1f262d] px-2 py-0.5 text-[11px] sm:text-xs text-[#eef2f6] shrink-0"
                title={fav.year ? `${fav.title} (${fav.year})` : fav.title}
              >
                <Star className="w-3 h-3 text-[#ff8000] fill-[#ff8000] shrink-0" />
                <span className="max-w-[130px] sm:max-w-[160px] truncate">{fav.title}</span>
              </span>
            ))}
          </div>
        )}

        <div className="relative">
          <nav
            ref={navRef}
            data-tour="dash-tabs"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-px -mb-px"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`whitespace-nowrap px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium border-b-2 transition-colors ${
                    active
                      ? 'border-[#00e054] text-[#eef2f6]'
                      : 'border-transparent text-[#99aabb] hover:text-[#eef2f6] hover:border-[#2c3440]'
                  }`}
                >
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </nav>
          {showTabFade && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#14181c] to-transparent"
            />
          )}
        </div>
      </div>
    </header>
  );
}
