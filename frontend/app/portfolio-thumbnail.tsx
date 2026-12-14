"use client";

import Image from "next/image";
import { useState } from "react";
import { previewImage, type Portfolio } from "./portfolio";

export function PortfolioThumbnail({ portfolio, sizes }: Readonly<{
  portfolio: Portfolio;
  sizes: string;
}>) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="portfolio-thumbnail" aria-hidden="true">
      {failed ? (
        <span className="thumbnail-placeholder">
          <strong>{portfolio.linked ? new URL(portfolio.siteUrl).hostname : portfolio.title}</strong>
          <span>{portfolio.linked ? "Website ansehen" : "Live-Vorschau öffnen"}</span>
        </span>
      ) : (
        <Image src={previewImage(portfolio)} alt="" fill unoptimized sizes={sizes} onError={() => setFailed(true)} />
      )}
    </span>
  );
}
