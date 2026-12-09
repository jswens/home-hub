import { useEffect, useRef, useState, type RefObject } from "react";
import { layoutFor, type Layout } from "./layout";

/** Current time, refreshed every `intervalMs`. */
export function useNow(intervalMs = 15_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Layout for the element's current size; follows resizes and rotation. */
export function useLayout(ref: RefObject<HTMLElement | null>): Layout {
  const [layout, setLayout] = useState<Layout>(() => layoutFor(window.innerWidth, window.innerHeight));
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setLayout(layoutFor(width, height));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return layout;
}

/** Detects horizontal swipes on the returned ref: "left" means go forward, "right" back. */
export function useSwipe<T extends HTMLElement>(onSwipe: (direction: "left" | "right") => void, threshold = 60) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let startX: number | null = null;
    let startY = 0;
    const down = (e: PointerEvent) => {
      startX = e.clientX;
      startY = e.clientY;
    };
    const up = (e: PointerEvent) => {
      if (startX === null) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      startX = null;
      if (Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy) * 1.5) onSwipe(dx < 0 ? "left" : "right");
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", up);
    };
  }, [onSwipe, threshold]);
  return ref;
}

/** Calls `onIdle` after `ms` with no touch, mouse or key input. */
export function useIdle(enabled: boolean, ms: number, onIdle: () => void) {
  useEffect(() => {
    if (!enabled) return;
    let timer = setTimeout(onIdle, ms);
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(onIdle, ms);
    };
    const events = ["pointerdown", "keydown", "wheel"] as const;
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [enabled, ms, onIdle]);
}

/** Kiosk-only behaviour is enabled with `?kiosk=1` in the URL. */
export function isKioskMode(search = window.location.search): boolean {
  const value = new URLSearchParams(search).get("kiosk");
  return value === "1" || value === "true";
}
