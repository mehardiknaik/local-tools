import { useEffect, useRef, useState, type RefObject } from 'react';

/** Plot geometry shared by the calculator charts. */
export const HEIGHT = 240;
export const PAD = { top: 16, right: 12, bottom: 28, left: 56 };
export const TICKS = 4;

/** Round max up to 1, 2 or 5 × 10^n per tick, so the axis ticks are round numbers. */
export function niceMax(max: number, ticks = TICKS) {
  if (max <= 0) return 1;
  const raw = max / ticks;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  return step * ticks;
}

/** Width of an element, kept up to date as it resizes. */
export function useWidth<T extends HTMLElement>(initial = 600) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * While `open`, a tap or click outside the element calls `close`. Touch has no
 * pointer leaving the chart, so this is how a tapped tooltip goes away.
 */
export function useTapAway(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [ref, open, close]);
}

/** Every how many points to label the x axis, so labels never collide. */
export const labelEvery = (count: number, plotW: number) =>
  Math.max(1, Math.ceil(count / Math.max(1, Math.floor(plotW / 48))));

/** Left edge of a tooltip centred on x, kept inside the chart. */
export const tooltipLeft = (x: number, width: number) =>
  Math.min(Math.max(x, 90), Math.max(90, width - 90));
