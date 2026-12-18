import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { interpolate } from '../../i18n/formatters';
import { useI18n } from '../../i18n/I18nContext';

export type TourMode = 'landing' | 'dashboard';

export interface RectLike {
  top: number;
  left: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

export type PopoverPlacement = 'bottom' | 'top' | 'left' | 'right' | 'center' | 'pinned-bottom';

export interface PopoverLayout {
  top: number;
  left: number;
  width: number;
  placement: PopoverPlacement;
  arrowLeft: number | null;
  arrowTop: number | null;
}

export interface ProductTourProps {
  mode: TourMode;
  onClose: () => void;
  onStepChange?: (target: string) => void;
  onExploreDemoAndTour?: () => void;
}

const SPOTLIGHT_PAD = 8;
const VIEWPORT_MARGIN = 12;
const POPOVER_GAP = 14;

export function clampTourStep(stepIndex: number, totalSteps: number): number {
  if (totalSteps <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(totalSteps - 1, stepIndex));
}

export function computePopoverLayout(
  targetRect: RectLike | null,
  viewportW: number,
  viewportH: number,
  popoverW: number,
  popoverH: number,
): PopoverLayout {
  const safeW = Math.min(popoverW, Math.max(240, viewportW - VIEWPORT_MARGIN * 2));
  const safeH = Math.min(popoverH, Math.max(160, viewportH - VIEWPORT_MARGIN * 2));

  if (!targetRect || targetRect.width <= 0 || targetRect.height <= 0) {
    return {
      top: Math.max(VIEWPORT_MARGIN, Math.round((viewportH - safeH) / 2)),
      left: Math.max(VIEWPORT_MARGIN, Math.round((viewportW - safeW) / 2)),
      width: safeW,
      placement: 'center',
      arrowLeft: null,
      arrowTop: null,
    };
  }

  const cutTop = Math.max(0, targetRect.top - SPOTLIGHT_PAD);
  const cutBottom = Math.min(viewportH, targetRect.bottom + SPOTLIGHT_PAD);
  const cutLeft = Math.max(0, targetRect.left - SPOTLIGHT_PAD);
  const cutRight = Math.min(viewportW, targetRect.right + SPOTLIGHT_PAD);
  const targetCenterX = (cutLeft + cutRight) / 2;
  const targetCenterY = (cutTop + cutBottom) / 2;

  const spaceBelow = viewportH - cutBottom - VIEWPORT_MARGIN;
  const spaceAbove = cutTop - VIEWPORT_MARGIN;
  const spaceRight = viewportW - cutRight - VIEWPORT_MARGIN;
  const spaceLeft = cutLeft - VIEWPORT_MARGIN;

  const isMobile = viewportW < 640;

  if (isMobile) {
    const left = Math.max(VIEWPORT_MARGIN, Math.round((viewportW - safeW) / 2));
    const arrowLeft = Math.max(18, Math.min(safeW - 18, Math.round(targetCenterX - left)));

    if (spaceBelow >= safeH + POPOVER_GAP) {
      return {
        top: Math.round(cutBottom + POPOVER_GAP),
        left,
        width: safeW,
        placement: 'bottom',
        arrowLeft,
        arrowTop: null,
      };
    }
    if (spaceAbove >= safeH + POPOVER_GAP) {
      return {
        top: Math.round(cutTop - POPOVER_GAP - safeH),
        left,
        width: safeW,
        placement: 'top',
        arrowLeft,
        arrowTop: null,
      };
    }
    return {
      top: Math.max(VIEWPORT_MARGIN, Math.round(viewportH - safeH - VIEWPORT_MARGIN)),
      left,
      width: safeW,
      placement: 'pinned-bottom',
      arrowLeft: null,
      arrowTop: null,
    };
  }

  const clampX = (x: number) =>
    Math.max(VIEWPORT_MARGIN, Math.min(viewportW - safeW - VIEWPORT_MARGIN, Math.round(x)));
  const clampY = (y: number) =>
    Math.max(VIEWPORT_MARGIN, Math.min(viewportH - safeH - VIEWPORT_MARGIN, Math.round(y)));

  if (spaceBelow >= safeH + POPOVER_GAP) {
    const left = clampX(targetCenterX - safeW / 2);
    return {
      top: Math.round(cutBottom + POPOVER_GAP),
      left,
      width: safeW,
      placement: 'bottom',
      arrowLeft: Math.max(18, Math.min(safeW - 18, Math.round(targetCenterX - left))),
      arrowTop: null,
    };
  }

  if (spaceAbove >= safeH + POPOVER_GAP) {
    const left = clampX(targetCenterX - safeW / 2);
    return {
      top: Math.round(cutTop - POPOVER_GAP - safeH),
      left,
      width: safeW,
      placement: 'top',
      arrowLeft: Math.max(18, Math.min(safeW - 18, Math.round(targetCenterX - left))),
      arrowTop: null,
    };
  }

  if (spaceRight >= safeW + POPOVER_GAP) {
    const top = clampY(targetCenterY - safeH / 2);
    return {
      top,
      left: Math.round(cutRight + POPOVER_GAP),
      width: safeW,
      placement: 'right',
      arrowLeft: null,
      arrowTop: Math.max(18, Math.min(safeH - 18, Math.round(targetCenterY - top))),
    };
  }

  if (spaceLeft >= safeW + POPOVER_GAP) {
    const top = clampY(targetCenterY - safeH / 2);
    return {
      top,
      left: Math.round(cutLeft - POPOVER_GAP - safeW),
      width: safeW,
      placement: 'left',
      arrowLeft: null,
      arrowTop: Math.max(18, Math.min(safeH - 18, Math.round(targetCenterY - top))),
    };
  }

  return {
    top: Math.max(VIEWPORT_MARGIN, Math.round(viewportH - safeH - VIEWPORT_MARGIN)),
    left: clampX(targetCenterX - safeW / 2),
    width: safeW,
    placement: 'pinned-bottom',
    arrowLeft: null,
    arrowTop: null,
  };
}

function toRectLike(domRect: DOMRect): RectLike {
  return {
    top: domRect.top,
    left: domRect.left,
    width: domRect.width,
    height: domRect.height,
    right: domRect.right,
    bottom: domRect.bottom,
  };
}

export function ProductTour({
  mode,
  onClose,
  onStepChange,
  onExploreDemoAndTour,
}: ProductTourProps) {
  const { t } = useI18n();
  const maskId = useId().replace(/:/g, '');
  const steps = mode === 'landing' ? t.tour.landingSteps : t.tour.dashboardSteps;
  const totalSteps = steps.length;

  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<RectLike | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [popoverHeight, setPopoverHeight] = useState(210);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setStepIndex(0);
  }, [mode]);

  const safeIndex = clampTourStep(stepIndex, totalSteps);
  const step = steps[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === totalSteps - 1;

  useEffect(() => {
    if (step) {
      onStepChange?.(step.target);
    }
  }, [step, onStepChange]);

  const measureTarget = useCallback(
    (shouldScroll: boolean) => {
      if (typeof window === 'undefined' || typeof document === 'undefined' || !step) {
        return null;
      }
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
      if (!el) {
        setTargetRect(null);
        return null;
      }
      if (shouldScroll) {
        const rect = el.getBoundingClientRect();
        const outOfView = rect.top < 16 || rect.bottom > window.innerHeight - 16;
        if (outOfView && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        }
      }
      const nextRect = toRectLike(el.getBoundingClientRect());
      if (nextRect.width > 0 && nextRect.height > 0) {
        setTargetRect(nextRect);
      } else {
        setTargetRect(null);
      }
      return el;
    },
    [step],
  );

  useEffect(() => {
    const el = measureTarget(true);
    const retryTimers = [80, 220, 420].map((delay) =>
      window.setTimeout(() => {
        measureTarget(false);
      }, delay),
    );

    const handleReposition = () => {
      measureTarget(false);
    };
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(handleReposition);
      observer.observe(el);
    }

    return () => {
      retryTimers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      observer?.disconnect();
    };
  }, [measureTarget, mode, safeIndex]);

  useEffect(() => {
    const node = popoverRef.current;
    if (!node) {
      return;
    }
    const nextH = Math.ceil(node.getBoundingClientRect().height);
    if (nextH > 0 && nextH !== popoverHeight) {
      setPopoverHeight(nextH);
    }
  }, [safeIndex, mode, viewport.w, t, popoverHeight]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        setStepIndex((prev) => clampTourStep(prev + 1, totalSteps));
      } else if (e.key === 'ArrowLeft') {
        setStepIndex((prev) => clampTourStep(prev - 1, totalSteps));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, totalSteps]);

  if (!step) {
    return null;
  }

  const desiredPopoverW = viewport.w < 640 ? viewport.w - VIEWPORT_MARGIN * 2 : 360;
  const layout = computePopoverLayout(
    targetRect,
    viewport.w,
    viewport.h,
    desiredPopoverW,
    popoverHeight,
  );

  const cutout = targetRect
    ? {
        x: Math.max(4, targetRect.left - SPOTLIGHT_PAD),
        y: Math.max(4, targetRect.top - SPOTLIGHT_PAD),
        w: Math.min(viewport.w - 8, targetRect.width + SPOTLIGHT_PAD * 2),
        h: Math.min(viewport.h - 8, targetRect.height + SPOTLIGHT_PAD * 2),
      }
    : null;

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-tour-title"
    >
      <svg
        className="fixed inset-0 w-full h-full cursor-pointer"
        viewBox={`0 0 ${viewport.w} ${viewport.h}`}
        preserveAspectRatio="none"
        onClick={onClose}
        aria-hidden="true"
      >
        <defs>
          <mask id={`tour-mask-${maskId}`}>
            <rect x="0" y="0" width={viewport.w} height={viewport.h} fill="white" />
            {cutout && (
              <rect
                x={cutout.x}
                y={cutout.y}
                width={cutout.w}
                height={cutout.h}
                rx="12"
                ry="12"
                fill="black"
                className="transition-all duration-200 ease-out"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={viewport.w}
          height={viewport.h}
          fill="rgba(8, 11, 14, 0.78)"
          mask={`url(#tour-mask-${maskId})`}
        />
      </svg>

      {cutout && (
        <div
          aria-hidden="true"
          style={{
            top: `${cutout.y}px`,
            left: `${cutout.x}px`,
            width: `${cutout.w}px`,
            height: `${cutout.h}px`,
          }}
          className="fixed pointer-events-none rounded-xl border-2 border-[#00e054] shadow-[0_0_0_4px_rgba(0,224,84,0.18),0_0_24px_rgba(0,224,84,0.35)] transition-all duration-200 ease-out"
        />
      )}

      <div
        ref={popoverRef}
        style={{
          top: `${layout.top}px`,
          left: `${layout.left}px`,
          width: `${layout.width}px`,
        }}
        className="fixed z-10 max-w-[calc(100vw-24px)] rounded-2xl border border-[#2c3440] bg-[#1f262d] p-4 shadow-2xl transition-all duration-200 ease-out"
      >
        {layout.placement === 'bottom' && layout.arrowLeft !== null && (
          <span
            aria-hidden="true"
            style={{ left: `${layout.arrowLeft - 6}px` }}
            className="absolute -top-[7px] w-3 h-3 rotate-45 border-l border-t border-[#2c3440] bg-[#1f262d]"
          />
        )}
        {layout.placement === 'top' && layout.arrowLeft !== null && (
          <span
            aria-hidden="true"
            style={{ left: `${layout.arrowLeft - 6}px` }}
            className="absolute -bottom-[7px] w-3 h-3 rotate-45 border-r border-b border-[#2c3440] bg-[#1f262d]"
          />
        )}
        {layout.placement === 'right' && layout.arrowTop !== null && (
          <span
            aria-hidden="true"
            style={{ top: `${layout.arrowTop - 6}px` }}
            className="absolute -left-[7px] w-3 h-3 rotate-45 border-l border-b border-[#2c3440] bg-[#1f262d]"
          />
        )}
        {layout.placement === 'left' && layout.arrowTop !== null && (
          <span
            aria-hidden="true"
            style={{ top: `${layout.arrowTop - 6}px` }}
            className="absolute -right-[7px] w-3 h-3 rotate-45 border-r border-t border-[#2c3440] bg-[#1f262d]"
          />
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-[#00e054]/15 px-2 py-0.5 text-[11px] font-bold text-[#00e054] tabular-nums">
              {interpolate(t.tour.stepCounter, {
                current: safeIndex + 1,
                total: totalSteps,
              })}
            </span>
            <div className="flex items-center gap-1.5" role="tablist" aria-label={t.tour.stepsAria}>
              {steps.map((item, idx) => {
                const active = idx === safeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={interpolate(t.tour.goToStepAria, {
                      step: idx + 1,
                      title: item.title,
                    })}
                    onClick={() => setStepIndex(idx)}
                    className={`h-2 rounded-full transition-all ${
                      active
                        ? 'w-5 bg-[#00e054]'
                        : idx < safeIndex
                          ? 'w-2 bg-[#40bcf4]'
                          : 'w-2 bg-[#2c3440] hover:bg-[#99aabb]'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.tour.closeAria}
            className="min-h-[36px] min-w-[36px] -mr-1.5 -mt-1 inline-flex items-center justify-center rounded-lg text-[#99aabb] hover:bg-[#283038] hover:text-[#eef2f6] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h2
          id="product-tour-title"
          className="mt-2.5 text-sm sm:text-base font-bold text-[#eef2f6] leading-snug"
        >
          {step.title}
        </h2>
        <p className="mt-1.5 text-xs sm:text-[13px] text-[#99aabb] leading-relaxed">
          {step.description}
        </p>

        <div className="mt-4 pt-3 border-t border-[#2c3440] flex flex-wrap items-center justify-between gap-2">
          {!isLast ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] sm:min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-[#99aabb] hover:text-[#eef2f6] hover:bg-[#283038] transition-colors"
              >
                {t.common.skip}
              </button>
              <div className="flex items-center gap-1.5 ml-auto">
                {!isFirst && (
                  <button
                    type="button"
                    onClick={() => setStepIndex((prev) => clampTourStep(prev - 1, totalSteps))}
                    className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-3 text-xs font-medium text-[#eef2f6] transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    {t.common.back}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStepIndex((prev) => clampTourStep(prev + 1, totalSteps))}
                  className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1 rounded-lg bg-[#00e054] hover:bg-[#00c84b] px-3.5 text-xs font-semibold text-[#14181c] transition-colors"
                >
                  {t.common.next}
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : mode === 'landing' ? (
            <div className="w-full flex flex-col gap-2">
              {onExploreDemoAndTour && (
                <button
                  type="button"
                  onClick={onExploreDemoAndTour}
                  className="min-h-[44px] sm:min-h-[36px] w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#00e054] hover:bg-[#00c84b] px-3.5 text-xs font-semibold text-[#14181c] transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {t.tour.exploreDemoAndTour}
                </button>
              )}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setStepIndex((prev) => clampTourStep(prev - 1, totalSteps))}
                  className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-3 text-xs font-medium text-[#eef2f6] transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  {t.common.back}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] sm:min-h-[34px] inline-flex items-center justify-center rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-3.5 text-xs font-semibold text-[#eef2f6] transition-colors"
                >
                  {t.tour.done}
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStepIndex((prev) => clampTourStep(prev - 1, totalSteps))}
                className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-[#2c3440] bg-[#14181c] hover:bg-[#283038] px-3 text-xs font-medium text-[#eef2f6] transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                {t.common.back}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] sm:min-h-[34px] inline-flex items-center justify-center rounded-lg bg-[#00e054] hover:bg-[#00c84b] px-4 text-xs font-semibold text-[#14181c] transition-colors"
              >
                {t.tour.gotIt}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
