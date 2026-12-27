"use client";

import React, { useEffect } from "react";

export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isTouchOrMobile =
      window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;

    // Preserve native scrolling on mobile/touch devices and reduced-motion users
    if (reduced || isTouchOrMobile) return;

    let destroyed = false;
    let cleanupFn: (() => void) | undefined;

    const init = async () => {
      const [{ default: Lenis }, { default: gsap }, { ScrollTrigger }] = await Promise.all([
        import("lenis"),
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);

      if (destroyed) return;
      gsap.registerPlugin(ScrollTrigger);

      const lenis = new Lenis({
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });

      const onScroll = () => ScrollTrigger.update();
      lenis.on("scroll", onScroll);

      const tick = (time: number) => {
        lenis.raf(time * 1000);
      };
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      const handleAnchorClick = (e: MouseEvent) => {
        const target = (e.target as HTMLElement | null)?.closest("a[href^='#'], a[href^='/#']") as
          | HTMLAnchorElement
          | null;
        if (!target) return;
        const href = target.getAttribute("href") || "";
        const hash = href.startsWith("/#") ? href.slice(1) : href;
        if (!hash || hash === "#") return;

        const el = document.querySelector(hash);
        if (el) {
          e.preventDefault();
          lenis.scrollTo(el as HTMLElement, { offset: -78 });
        }
      };

      document.addEventListener("click", handleAnchorClick);

      cleanupFn = () => {
        document.removeEventListener("click", handleAnchorClick);
        lenis.off("scroll", onScroll);
        gsap.ticker.remove(tick);
        lenis.destroy();
      };
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    let idleId: number | undefined;
    let timerId: number | undefined;

    if (typeof win.requestIdleCallback === "function") {
      idleId = win.requestIdleCallback(() => void init(), { timeout: 1500 });
    } else {
      timerId = window.setTimeout(() => void init(), 600);
    }

    return () => {
      destroyed = true;
      if (idleId !== undefined && typeof win.cancelIdleCallback === "function") {
        win.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
      cleanupFn?.();
    };
  }, []);

  return <>{children}</>;
}
