import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "CMS Portal | Shree Enterprises Kolhapur",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function PortalInternalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

