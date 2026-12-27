"use client";

import React from "react";
import Link from "next/link";
import { trackEvent, type ConversionEventName } from "@/lib/analytics";

interface TrackedAnchorProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  eventName: ConversionEventName;
  eventParams?: Record<string, string | number | boolean>;
}

export function TrackedAnchor({
  eventName,
  eventParams,
  onClick,
  children,
  ...rest
}: TrackedAnchorProps) {
  return (
    <a
      {...rest}
      onClick={(e) => {
        trackEvent(eventName, eventParams);
        onClick?.(e);
      }}
    >
      {children}
    </a>
  );
}

interface TrackedNextLinkProps extends React.ComponentProps<typeof Link> {
  eventName: ConversionEventName;
  eventParams?: Record<string, string | number | boolean>;
}

export function TrackedLink({
  eventName,
  eventParams,
  onClick,
  children,
  ...rest
}: TrackedNextLinkProps) {
  return (
    <Link
      {...rest}
      onClick={(e) => {
        trackEvent(eventName, eventParams);
        onClick?.(e);
      }}
    >
      {children}
    </Link>
  );
}

