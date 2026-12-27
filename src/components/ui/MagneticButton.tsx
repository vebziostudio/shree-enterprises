"use client";

import React, { useRef, useState } from "react";

interface RippleItem {
  id: number;
  x: number;
  y: number;
}

interface MagneticProps {
  children: React.ReactNode;
  className?: string;
  href?: string;
  target?: string;
  rel?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  download?: boolean | string;
  ariaLabel?: string;
}

export function MagneticButton({
  children,
  className = "",
  href,
  target,
  rel,
  onClick,
  type = "button",
  download,
  ariaLabel,
}: MagneticProps) {
  const ref = useRef<HTMLElement | null>(null);
  const [transform, setTransform] = useState("translate3d(0, 0, 0)");
  const [ripples, setRipples] = useState<RippleItem[]>([]);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.14;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
    setTransform(`translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`);
  };

  const handleMouseLeave = () => {
    setTransform("translate3d(0, 0, 0)");
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const id = Date.now();
    setRipples((prev) => [
      ...prev.slice(-2),
      { id, x: e.clientX - rect.left, y: e.clientY - rect.top },
    ]);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 550);
  };

  const innerContent = (
    <>
      {ripples.map((r) => (
        <span
          key={r.id}
          aria-hidden="true"
          style={{ left: r.x, top: r.y }}
          className="pointer-events-none absolute h-20 w-20 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-white/30"
        />
      ))}
      {children}
    </>
  );

  if (href) {
    return (
      <a
        ref={ref as React.RefObject<HTMLAnchorElement>}
        href={href}
        target={target}
        rel={rel}
        download={download}
        aria-label={ariaLabel}
        onClick={onClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onMouseDown={handleMouseDown}
        style={{ transform }}
        className={`relative overflow-hidden transition-transform duration-150 ease-out ${className}`}
      >
        {innerContent}
      </a>
    );
  }

  return (
    <button
      ref={ref as React.RefObject<HTMLButtonElement>}
      type={type}
      aria-label={ariaLabel}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onMouseDown={handleMouseDown}
      style={{ transform }}
      className={`relative overflow-hidden transition-transform duration-150 ease-out ${className}`}
    >
      {innerContent}
    </button>
  );
}

