"use client";

import React, { useEffect, useState } from "react";
import Script from "next/script";
import { CONSENT_CHANGED_EVENT, readConsentState } from "@/lib/consent";

interface ConsentGatedAnalyticsProps {
  gaId?: string;
  gtmId?: string;
  nonce?: string;
}

export function ConsentGatedAnalytics({
  gaId,
  gtmId,
  nonce,
}: ConsentGatedAnalyticsProps) {
  const [analyticsConsented, setAnalyticsConsented] = useState(false);

  useEffect(() => {
    const sync = () => {
      const state = readConsentState();
      setAnalyticsConsented(Boolean(state?.analytics));
    };
    const raf = window.requestAnimationFrame(sync);
    window.addEventListener(CONSENT_CHANGED_EVENT, sync);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener(CONSENT_CHANGED_EVENT, sync);
    };
  }, []);

  if (!analyticsConsented) return null;

  return (
    <>
      {gaId ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
            strategy="afterInteractive"
            nonce={nonce}
          />
          <Script id="ga4-init" strategy="afterInteractive" nonce={nonce}>
            {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${gaId}', { anonymize_ip: true });`}
          </Script>
        </>
      ) : null}

      {gtmId ? (
        <Script id="gtm-init" strategy="afterInteractive" nonce={nonce}>
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`}
        </Script>
      ) : null}
    </>
  );
}

