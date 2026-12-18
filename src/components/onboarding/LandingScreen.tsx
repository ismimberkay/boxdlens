import { useRef, useState } from 'react';
import {
  Archive,
  ArrowRight,
  BarChart3,
  ChevronDown,
  Globe2,
  HelpCircle,
  Info,
  Lock,
  Share2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { LanguageSwitcher } from '../layout/LanguageSwitcher';

interface LandingScreenProps {
  onFilesSelected: (files: File[]) => void;
  onTryDemo: () => void;
  onOpenGuide: () => void;
  hasLoadedDataset?: boolean;
  isDemoDataset?: boolean;
  onReturnToDashboard?: () => void;
  isIngesting: boolean;
  errorMessage: string | null;
}

export function LandingScreen({
  onFilesSelected,
  onTryDemo,
  onOpenGuide,
  hasLoadedDataset = false,
  isDemoDataset = false,
  onReturnToDashboard,
  isIngesting,
  errorMessage,
}: LandingScreenProps) {
  const { t } = useI18n();
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const returnLabel = isDemoDataset ? t.landing.returnToDemoDashboard : t.landing.returnToDashboard;

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files);
    if (dropped.length > 0) {
      onFilesSelected(dropped);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length > 0) {
      onFilesSelected(selected);
    }
    e.target.value = '';
  };

  return (
    <div className="min-h-screen bg-[#14181c] text-[#eef2f6] flex flex-col">
      <header className="border-b border-[#2c3440] bg-[#14181c]/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="BoxdLens"
            className="group flex items-center gap-2.5 shrink-0 cursor-pointer rounded-lg px-1.5 -mx-1.5 py-1 hover:opacity-90 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00e054]"
          >
            <div className="flex items-center gap-1">
              <span className="w-3 h-3 rounded-full bg-[#ff8000]" />
              <span className="w-3 h-3 rounded-full bg-[#00e054]" />
              <span className="w-3 h-3 rounded-full bg-[#40bcf4]" />
            </div>
            <span className="text-lg font-bold tracking-tight text-[#eef2f6] group-hover:text-[#00e054] transition-colors">
              BoxdLens
            </span>
          </button>
          <div data-tour="landing-controls" className="flex items-center gap-2">
            {hasLoadedDataset && onReturnToDashboard && (
              <button
                type="button"
                onClick={onReturnToDashboard}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#00e054] hover:bg-[#00c84b] px-3.5 py-1.5 text-xs font-semibold text-[#14181c] transition-colors"
              >
                <span>{returnLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenGuide}
              aria-label={t.common.openGuide}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2c3440] bg-[#1f262d] hover:bg-[#283038] px-3 py-1.5 text-xs font-medium text-[#eef2f6] transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#40bcf4]" />
              <span>{t.common.guide}</span>
            </button>
            <LanguageSwitcher compact />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div data-tour="landing-hero" className="text-center max-w-3xl mx-auto">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#eef2f6] leading-tight">
            {t.landing.heroTitle.split('{brand}')[0]}
            <span className="text-[#00e054]">Letterboxd</span>
            {t.landing.heroTitle.split('{brand}')[1] ?? ''}
          </h1>
          <p className="mt-4 text-sm sm:text-lg text-[#99aabb] leading-relaxed">
            {t.landing.heroSubtitle}
          </p>
        </div>

        <div className="mt-10 max-w-2xl mx-auto">
          <div
            data-tour="landing-dropzone"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative rounded-2xl border-2 border-dashed p-6 sm:p-10 text-center transition-all ${
              isDragging
                ? 'border-[#00e054] bg-[#00e054]/10'
                : 'border-[#2c3440] bg-[#1f262d] hover:border-[#40bcf4]/70 hover:bg-[#283038]'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".zip,.csv"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="mx-auto w-14 h-14 rounded-2xl bg-[#14181c] border border-[#2c3440] flex items-center justify-center mb-4">
              {isIngesting ? (
                <div className="w-6 h-6 border-2 border-[#00e054] border-t-transparent rounded-full animate-spin" />
              ) : (
                <Upload className="w-6 h-6 text-[#00e054]" />
              )}
            </div>
            <p className="text-base sm:text-lg font-semibold text-[#eef2f6]">
              {isIngesting ? t.landing.processing : t.landing.dropHeadline}
            </p>
            <p className="mt-2 text-xs sm:text-sm text-[#99aabb]">
              {t.landing.dropSubBefore} <span className="text-[#eef2f6]">watched.csv</span>,{' '}
              <span className="text-[#eef2f6]">diary.csv</span>, <span className="text-[#eef2f6]">ratings.csv</span>{' '}
              {t.landing.dropSubAnd} <span className="text-[#eef2f6]">reviews.csv</span>
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {hasLoadedDataset && onReturnToDashboard && (
                <button
                  type="button"
                  onClick={onReturnToDashboard}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#00e054] hover:bg-[#00c84b] px-5 py-2.5 text-sm font-semibold text-[#14181c] transition-colors"
                >
                  <span>{returnLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className={`min-h-[44px] inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors ${
                  hasLoadedDataset && onReturnToDashboard
                    ? 'border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] text-[#eef2f6]'
                    : 'bg-[#00e054] hover:bg-[#00c84b] text-[#14181c]'
                }`}
              >
                <Archive className="w-4 h-4" />
                {t.landing.chooseFiles}
              </button>
              <button
                data-tour="landing-demo-btn"
                type="button"
                onClick={onTryDemo}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-5 py-2.5 text-sm font-semibold text-[#eef2f6] transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#ff8000]" />
                {t.landing.tryDemo}
              </button>
            </div>
            <p className="mt-5 inline-flex items-center justify-center gap-1.5 text-xs text-[#99aabb]">
              <Lock className="w-3.5 h-3.5 shrink-0 text-[#99aabb]" />
              <span>{t.landing.privacyNote}</span>
            </p>
          </div>

          {errorMessage && (
            <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {errorMessage}
            </div>
          )}
        </div>

        <div data-tour="landing-export-guide" className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#ff8000] mb-2">
              {t.landing.step1Label}
            </div>
            <h3 className="font-semibold text-[#eef2f6]">{t.landing.step1Title}</h3>
            <p className="mt-1.5 text-sm text-[#99aabb]">
              {t.landing.step1Body.split(/(\{path\})/).map((part, idx) =>
                part === '{path}' ? (
                  <span key={idx} className="text-[#eef2f6]">
                    {t.landing.step1BodyHighlight}
                  </span>
                ) : (
                  part
                ),
              )}
            </p>
          </div>
          <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#00e054] mb-2">
              {t.landing.step2Label}
            </div>
            <h3 className="font-semibold text-[#eef2f6]">{t.landing.step2Title}</h3>
            <p className="mt-1.5 text-sm text-[#99aabb]">
              {t.landing.step2Body.split(/(\{action\}|\{ext\})/).map((part, idx) => {
                if (part === '{action}') {
                  return (
                    <span key={idx} className="text-[#eef2f6]">
                      {t.landing.step2BodyHighlight}
                    </span>
                  );
                }
                if (part === '{ext}') {
                  return (
                    <span key={idx} className="text-[#eef2f6]">
                      .zip
                    </span>
                  );
                }
                return part;
              })}
            </p>
          </div>
          <div className="rounded-xl border border-[#2c3440] bg-[#1f262d] p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#40bcf4] mb-2">
              {t.landing.step3Label}
            </div>
            <h3 className="font-semibold text-[#eef2f6]">{t.landing.step3Title}</h3>
            <p className="mt-1.5 text-sm text-[#99aabb]">{t.landing.step3Body}</p>
          </div>
        </div>

        <details className="group mt-4 rounded-xl border border-[#2c3440] bg-[#1b222a] px-4 py-3 text-xs sm:text-sm text-[#99aabb]">
          <summary className="flex items-center justify-between gap-2 cursor-pointer list-none select-none text-[#eef2f6]/90 hover:text-[#eef2f6] transition-colors [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2 min-w-0 font-medium">
              <Info className="w-4 h-4 text-[#40bcf4] shrink-0" />
              <span className="leading-snug">{t.landing.whyZipTitle}</span>
            </span>
            <ChevronDown className="w-4 h-4 text-[#99aabb] shrink-0 transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <p className="mt-2.5 pl-6 text-xs sm:text-sm text-[#99aabb] leading-relaxed">
            {t.landing.whyZipBody}
          </p>
        </details>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm text-[#99aabb]">
          <div className="flex items-start gap-3 rounded-xl border border-[#2c3440]/70 bg-[#1f262d]/60 p-4">
            <BarChart3 className="w-5 h-5 text-[#00e054] shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-[#eef2f6]">{t.landing.feature1Title}</div>
              <p className="mt-1 text-xs">{t.landing.feature1Body}</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-[#2c3440]/70 bg-[#1f262d]/60 p-4">
            <Globe2 className="w-5 h-5 text-[#40bcf4] shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-[#eef2f6]">{t.landing.feature2Title}</div>
              <p className="mt-1 text-xs">{t.landing.feature2Body}</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-[#00e054]/40 bg-[#1f262d]/80 p-4">
            <Share2 className="w-5 h-5 text-[#ff8000] shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-[#eef2f6]">{t.landing.feature3Title}</div>
              <p className="mt-1 text-xs">{t.landing.feature3Body}</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
