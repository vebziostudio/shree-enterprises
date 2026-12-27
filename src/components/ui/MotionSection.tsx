"use client";

import React, { useEffect, useRef } from "react";

interface MotionSectionProps {
  children: React.ReactNode;
  id?: string;
  className?: string;
  ariaLabelledBy?: string;
}

export function MotionSection({ children, id, className = "", ariaLabelledBy }: MotionSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const revealItems = Array.from(el.querySelectorAll<HTMLElement>("[data-gsap-reveal]"));
    if (revealItems.length === 0) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            revealItems.forEach((item, idx) => {
              item.style.transition = `opacity 0.5s cubic-bezier(0.22, 1, 0.36, 1) ${idx * 60}ms, transform 0.5s cubic-bezier(0.22, 1, 0.36, 1) ${idx * 60}ms`;
              item.style.opacity = "1";
              item.style.transform = "translate3d(0, 0, 0)";
            });
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id={id}
      ref={sectionRef}
      aria-labelledby={ariaLabelledBy}
      className={`[content-visibility:auto] [contain-intrinsic-size:auto_600px] ${className}`}
    >
      {children}
    </section>
  );
}
