import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Share2, X } from 'lucide-react';
import { interpolate } from '../../i18n/formatters';
import { useI18n } from '../../i18n/I18nContext';
import type { HabitMetrics } from '../../analytics/habitMetrics';
import type { MetadataMetrics } from '../../analytics/metadataMetrics';
import type { OverviewMetrics } from '../../analytics/overviewMetrics';
import type { YearFilter } from '../../types/letterboxd';

interface ShareCardModalProps {
  username: string;
  yearFilter: YearFilter;
  overview: OverviewMetrics;
  habits: HabitMetrics;
  metadata: MetadataMetrics;
  onClose: () => void;
}

type CardAspect = 'portrait' | 'landscape';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function truncateCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }
  const ellipsis = '…';
  let end = text.length;
  while (end > 0 && ctx.measureText(`${text.slice(0, end)}${ellipsis}`).width > maxWidth) {
    end -= 1;
  }
  return `${text.slice(0, end).trimEnd()}${ellipsis}`;
}

export function ShareCardModal({
  username,
  yearFilter,
  overview,
  habits,
  metadata,
  onClose,
}: ShareCardModalProps) {
  const { locale, t, formatCount, formatMonthYear, formatDecade, formatCountryName } = useI18n();
  const [aspect, setAspect] = useState<CardAspect>('portrait');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const canCopyImage = useMemo(
    () =>
      typeof navigator !== 'undefined' &&
      Boolean(navigator.clipboard?.write) &&
      typeof ClipboardItem !== 'undefined',
    [],
  );

  const canNativeShare = useMemo(() => {
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.share !== 'function' ||
      typeof navigator.canShare !== 'function' ||
      typeof File === 'undefined'
    ) {
      return false;
    }
    try {
      return navigator.canShare({
        files: [new File([], 'recap.png', { type: 'image/png' })],
      });
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const width = 1200;
  const height = aspect === 'portrait' ? 1500 : 675;
  const periodTitle =
    yearFilter === 'all'
      ? t.shareCard.allTimeProfile
      : interpolate(t.shareCard.yearDiary, { year: yearFilter });
  const numLocale = locale === 'tr' ? 'tr-TR' : 'en-US';
  const trimmedUsername = username.trim();
  const displayHandle =
    trimmedUsername && trimmedUsername !== 'Letterboxd Member'
      ? `@${trimmedUsername}`
      : t.common.memberFallback;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    canvas.width = width;
    canvas.height = height;

    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#14181c');
    bgGrad.addColorStop(1, '#1a222a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const drawDots = (x: number, y: number, radius: number) => {
      const colors = ['#ff8000', '#00e054', '#40bcf4'];
      colors.forEach((c, idx) => {
        ctx.beginPath();
        ctx.fillStyle = c;
        ctx.arc(x + idx * (radius * 2.4), y, radius, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    const topDirector = metadata.mostWatchedDirectors[0]?.name ?? null;
    const topCountryObj = metadata.countries[0] ?? null;
    const topCountry = topCountryObj
      ? formatCountryName(topCountryObj.iso, topCountryObj.name)
      : null;
    const primaryFilmCount =
      yearFilter === 'all' ? overview.totalWatchedCatalog : overview.diaryLogsCount;
    const primaryFilmLabel =
      yearFilter === 'all' ? t.shareCard.filmsWatched : t.shareCard.diaryLogs;
    const streakDayUnit =
      overview.longestStreakDays === 1 ? t.shareCard.dayUpperOne : t.shareCard.dayUpperOther;
    const activeMonthText = overview.mostActiveMonth
      ? formatMonthYear(overview.mostActiveMonth.label)
      : '—';

    const stats: Array<{ label: string; value: string; accent: string }> = [
      {
        label: primaryFilmLabel,
        value: primaryFilmCount.toLocaleString(numLocale),
        accent: '#00e054',
      },
      {
        label: t.shareCard.avgRating,
        value: overview.averageRating !== null ? `${overview.averageRating.toFixed(2)} ★` : '—',
        accent: '#ff8000',
      },
      {
        label: t.shareCard.longestStreak,
        value: `${overview.longestStreakDays.toLocaleString(numLocale)} ${streakDayUnit}`,
        accent: '#40bcf4',
      },
      {
        label: t.shareCard.topDecade,
        value: overview.favoriteDecade ? formatDecade(overview.favoriteDecade.decade) : '—',
        accent: '#eef2f6',
      },
    ];

    if (aspect === 'portrait') {
      drawDots(80, 92, 12);
      ctx.fillStyle = '#99aabb';
      ctx.font = '700 22px Inter, system-ui, sans-serif';
      ctx.fillText(periodTitle, 175, 100, width - 250);

      ctx.fillStyle = '#eef2f6';
      ctx.font = '800 62px Inter, system-ui, sans-serif';
      ctx.fillText(truncateCanvasText(ctx, displayHandle, width - 152), 76, 185, width - 152);

      ctx.strokeStyle = '#2c3440';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(76, 224);
      ctx.lineTo(width - 76, 224);
      ctx.stroke();

      const cardW = 508;
      const cardH = 190;
      const gap = 32;
      stats.forEach((st, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 76 + col * (cardW + gap);
        const y = 264 + row * (cardH + gap);

        drawRoundedRect(ctx, x, y, cardW, cardH, 20);
        ctx.fillStyle = '#1f262d';
        ctx.fill();
        ctx.strokeStyle = '#2c3440';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#99aabb';
        ctx.font = '700 20px Inter, system-ui, sans-serif';
        ctx.fillText(st.label, x + 32, y + 54, cardW - 64);

        ctx.fillStyle = st.accent;
        ctx.font = '800 58px Inter, system-ui, sans-serif';
        ctx.fillText(st.value, x + 32, y + 136, cardW - 64);
      });

      const histY = 720;
      drawRoundedRect(ctx, 76, histY, width - 152, 340, 20);
      ctx.fillStyle = '#1f262d';
      ctx.fill();
      ctx.strokeStyle = '#2c3440';
      ctx.stroke();

      ctx.fillStyle = '#99aabb';
      ctx.font = '700 20px Inter, system-ui, sans-serif';
      ctx.fillText(t.shareCard.ratingDistTitle, 112, histY + 52, width - 224);

      const maxBucket = Math.max(1, ...habits.ratingDistribution.map((b) => b.count));
      const barAreaW = width - 240;
      const barStep = barAreaW / habits.ratingDistribution.length;
      const barW = barStep - 16;

      habits.ratingDistribution.forEach((b, idx) => {
        const bx = 120 + idx * barStep;
        if (b.count > 0) {
          const barH = Math.max(8, (b.count / maxBucket) * 190);
          const by = histY + 275 - barH;
          drawRoundedRect(ctx, bx, by, barW, barH, 8);
          ctx.fillStyle = b.numeric >= 4 ? '#00e054' : b.numeric >= 3 ? '#40bcf4' : '#ff8000';
          ctx.fill();
        } else {
          ctx.fillStyle = '#2c3440';
          ctx.fillRect(bx, histY + 273, barW, 2);
        }

        ctx.fillStyle = '#99aabb';
        ctx.font = '600 18px Inter, system-ui, sans-serif';
        ctx.fillText(b.rating, bx + barW / 2 - 14, histY + 308);
      });

      const metaY = 1100;
      drawRoundedRect(ctx, 76, metaY, width - 152, 230, 20);
      ctx.fillStyle = '#1f262d';
      ctx.fill();
      ctx.strokeStyle = '#2c3440';
      ctx.stroke();

      ctx.fillStyle = '#99aabb';
      ctx.font = '700 20px Inter, system-ui, sans-serif';
      ctx.fillText(
        topDirector ? t.shareCard.topDirector : t.shareCard.likedFilms,
        112,
        metaY + 58,
        476,
      );
      ctx.fillStyle = '#eef2f6';
      ctx.font = '800 36px Inter, system-ui, sans-serif';
      const portraitLeftValue = topDirector ?? formatCount(overview.likedCount, 'film');
      ctx.fillText(truncateCanvasText(ctx, portraitLeftValue, 476), 112, metaY + 112, 476);

      ctx.fillStyle = '#99aabb';
      ctx.font = '700 20px Inter, system-ui, sans-serif';
      ctx.fillText(
        topCountry ? t.shareCard.topCountry : t.shareCard.rewatchRate,
        620,
        metaY + 58,
        476,
      );
      ctx.fillStyle = '#eef2f6';
      ctx.font = '800 36px Inter, system-ui, sans-serif';
      const portraitRightValue = topCountry ?? `${overview.rewatchRate.toFixed(1)}%`;
      ctx.fillText(truncateCanvasText(ctx, portraitRightValue, 476), 620, metaY + 112, 476);

      ctx.fillStyle = '#99aabb';
      ctx.font = '600 20px Inter, system-ui, sans-serif';
      ctx.fillText(
        `${t.shareCard.mostActiveMonth}: ${activeMonthText}   ·   ${t.shareCard.watchlist}: ${overview.watchlistCount.toLocaleString(numLocale)}`,
        112,
        metaY + 184,
        width - 224,
      );

      ctx.fillStyle = '#99aabb';
      ctx.font = '600 22px Inter, system-ui, sans-serif';
      ctx.fillText(t.shareCard.portraitFooter, 76, height - 64, width - 260);
      drawDots(width - 156, height - 72, 9);
    } else {
      drawDots(64, 68, 10);
      ctx.fillStyle = '#99aabb';
      ctx.font = '700 18px Inter, system-ui, sans-serif';
      ctx.fillText(periodTitle, 145, 74, width - 200);

      ctx.fillStyle = '#eef2f6';
      ctx.font = '800 46px Inter, system-ui, sans-serif';
      ctx.fillText(truncateCanvasText(ctx, displayHandle, width - 120), 60, 140, width - 120);

      const boxW = 250;
      const boxH = 148;
      stats.forEach((st, idx) => {
        const x = 60 + idx * (boxW + 26);
        const y = 176;
        drawRoundedRect(ctx, x, y, boxW, boxH, 16);
        ctx.fillStyle = '#1f262d';
        ctx.fill();
        ctx.strokeStyle = '#2c3440';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#99aabb';
        ctx.font = '700 16px Inter, system-ui, sans-serif';
        ctx.fillText(st.label, x + 22, y + 42, boxW - 44);

        ctx.fillStyle = st.accent;
        ctx.font = '800 40px Inter, system-ui, sans-serif';
        ctx.fillText(st.value, x + 22, y + 106, boxW - 44);
      });

      drawRoundedRect(ctx, 60, 354, 660, 236, 16);
      ctx.fillStyle = '#1f262d';
      ctx.fill();
      ctx.strokeStyle = '#2c3440';
      ctx.stroke();

      ctx.fillStyle = '#99aabb';
      ctx.font = '700 16px Inter, system-ui, sans-serif';
      ctx.fillText(t.shareCard.ratingDistShort, 84, 392, 600);

      const maxBucket = Math.max(1, ...habits.ratingDistribution.map((b) => b.count));
      const barStep = 600 / habits.ratingDistribution.length;
      habits.ratingDistribution.forEach((b, idx) => {
        const bx = 88 + idx * barStep;
        if (b.count > 0) {
          const barH = Math.max(6, (b.count / maxBucket) * 124);
          const by = 548 - barH;
          drawRoundedRect(ctx, bx, by, barStep - 12, barH, 6);
          ctx.fillStyle = b.numeric >= 4 ? '#00e054' : b.numeric >= 3 ? '#40bcf4' : '#ff8000';
          ctx.fill();
        } else {
          ctx.fillStyle = '#2c3440';
          ctx.fillRect(bx, 546, barStep - 12, 2);
        }

        ctx.fillStyle = '#99aabb';
        ctx.font = '600 13px Inter, system-ui, sans-serif';
        ctx.fillText(b.rating, bx + 8, 572);
      });

      drawRoundedRect(ctx, 746, 354, 394, 236, 16);
      ctx.fillStyle = '#1f262d';
      ctx.fill();
      ctx.strokeStyle = '#2c3440';
      ctx.stroke();

      ctx.fillStyle = '#99aabb';
      ctx.font = '700 15px Inter, system-ui, sans-serif';
      ctx.fillText(
        topDirector ? t.shareCard.topDirector : t.shareCard.likedFilms,
        772,
        400,
        342,
      );
      ctx.fillStyle = '#eef2f6';
      ctx.font = '800 28px Inter, system-ui, sans-serif';
      const landTopValue = topDirector ?? formatCount(overview.likedCount, 'film');
      ctx.fillText(truncateCanvasText(ctx, landTopValue, 342), 772, 440, 342);

      ctx.fillStyle = '#99aabb';
      ctx.font = '700 15px Inter, system-ui, sans-serif';
      ctx.fillText(
        topCountry ? t.shareCard.topCountry : t.shareCard.rewatchRate,
        772,
        496,
        342,
      );
      ctx.fillStyle = '#eef2f6';
      ctx.font = '800 28px Inter, system-ui, sans-serif';
      const landBottomValue = topCountry ?? `${overview.rewatchRate.toFixed(1)}%`;
      ctx.fillText(truncateCanvasText(ctx, landBottomValue, 342), 772, 536, 342);

      ctx.fillStyle = '#99aabb';
      ctx.font = '600 16px Inter, system-ui, sans-serif';
      ctx.fillText(t.shareCard.landscapeFooter, 60, height - 30, width - 120);
    }
  }, [
    aspect,
    displayHandle,
    yearFilter,
    overview,
    habits,
    metadata,
    periodTitle,
    width,
    height,
    locale,
    t,
    numLocale,
    formatCount,
    formatMonthYear,
    formatDecade,
    formatCountryName,
  ]);

  const getFilename = (): string => {
    const periodSlug = yearFilter === 'all' ? 'all-time' : String(yearFilter);
    const safeUser =
      username
        .replace(/[^a-z0-9_-]+/gi, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase() || 'member';
    return `boxdlens-${safeUser}-${periodSlug}-${aspect}.png`;
  };

  const getCanvasBlob = (): Promise<Blob | null> =>
    new Promise((resolve) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        resolve(null);
        return;
      }
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = getFilename();
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyImage = async () => {
    if (!canCopyImage) {
      return;
    }
    try {
      const blob = await getCanvasBlob();
      if (!blob) {
        throw new Error('Blob unavailable');
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyState('idle');
      copyTimerRef.current = null;
    }, 2200);
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) {
      return;
    }
    try {
      const blob = await getCanvasBlob();
      if (!blob) {
        return;
      }
      const file = new File([blob], getFilename(), { type: 'image/png' });
      await navigator.share({
        files: [file],
        title: `BoxdLens — ${periodTitle}`,
      });
    } catch {
      return;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.shareCard.modalTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-3xl max-h-[90dvh] rounded-2xl border border-[#2c3440] bg-[#1f262d] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#2c3440] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#eef2f6]">{t.shareCard.modalTitle}</h2>
            <p className="text-xs text-[#99aabb]">{t.shareCard.modalSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.shareCard.closeAria}
            className="rounded-lg p-1.5 text-[#99aabb] hover:bg-[#283038] hover:text-[#eef2f6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap rounded-lg border border-[#2c3440] bg-[#14181c] p-1 text-xs">
              <button
                type="button"
                onClick={() => setAspect('portrait')}
                className={`px-3 py-1.5 rounded-md font-medium tabular-nums transition-colors ${
                  aspect === 'portrait'
                    ? 'bg-[#283038] text-[#eef2f6]'
                    : 'text-[#99aabb] hover:text-[#eef2f6]'
                }`}
              >
                {t.shareCard.portraitLabel}
              </button>
              <button
                type="button"
                onClick={() => setAspect('landscape')}
                className={`px-3 py-1.5 rounded-md font-medium tabular-nums transition-colors ${
                  aspect === 'landscape'
                    ? 'bg-[#283038] text-[#eef2f6]'
                    : 'text-[#99aabb] hover:text-[#eef2f6]'
                }`}
              >
                {t.shareCard.landscapeLabel}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canCopyImage && (
                <button
                  type="button"
                  onClick={handleCopyImage}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-3.5 py-2 text-xs font-medium text-[#eef2f6] transition-colors"
                >
                  {copyState === 'copied' ? (
                    <Check className="w-4 h-4 text-[#00e054]" />
                  ) : (
                    <Copy className="w-4 h-4 text-[#40bcf4]" />
                  )}
                  <span>
                    {copyState === 'copied'
                      ? t.shareCard.copied
                      : copyState === 'error'
                        ? t.shareCard.copyFailed
                        : t.shareCard.copyImage}
                  </span>
                </button>
              )}

              {canNativeShare && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-3.5 py-2 text-xs font-medium text-[#eef2f6] transition-colors"
                >
                  <Share2 className="w-4 h-4 text-[#ff8000]" />
                  <span>{t.shareCard.shareNative}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-2 rounded-lg bg-[#00e054] hover:bg-[#00c84b] px-4 py-2 text-xs font-semibold text-[#14181c] transition-colors"
              >
                <Download className="w-4 h-4" />
                {t.shareCard.downloadPng}
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#2c3440] bg-[#14181c] p-4 flex justify-center">
            <canvas
              ref={canvasRef}
              className="max-h-[58vh] w-auto max-w-full rounded-lg shadow-xl border border-[#2c3440]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
