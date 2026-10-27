"use client";

import { useState } from "react";

export function RestaurantLogo({ src, name }: { src?: string; name: string }) {
  const [failedSource, setFailedSource] = useState<string>();
  if (!src || failedSource === src) return <span aria-label={`${name} logo unavailable`}>🍽️</span>;
  // Restaurant uploads can be data URIs, so render the original source directly.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="restaurant-mini-logo" src={src} alt={`${name} logo`} width={36} height={36} onError={() => setFailedSource(src)} />;
}
