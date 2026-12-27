"use client";

import React from "react";
import { SmoothScrollProvider } from "@/components/layout/SmoothScrollProvider";
import { CookieConsentBanner } from "@/components/layout/CookieConsentBanner";
import { ConsentGatedAnalytics } from "@/components/analytics/ConsentGatedAnalytics";

export function PublicRuntimeShell({
  gaId,
  gtmId,
  nonce,
  children,
}: {
  gaId?: string;
  gtmId?: string;
  nonce?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <SmoothScrollProvider>{children}</SmoothScrollProvider>
      <CookieConsentBanner />
      <ConsentGatedAnalytics gaId={gaId} gtmId={gtmId} nonce={nonce} />
    </>
  );
}

