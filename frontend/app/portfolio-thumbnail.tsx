"use client";

import Image from "next/image";
import { useState } from "react";
import { previewImage, type Portfolio } from "./portfolio";

export function PortfolioThumbnail({ portfolio, sizes }: Readonly<{
  portfolio: Portfolio;
  sizes: string;
}>) {
  const [previewFailed, setPreviewFailed] = useState(false);

  return (
    <span className="portfolio-thumbnail" aria-hidden="true">
      <span className="thumbnail-placeholder">{previewFailed ? "Live-Vorschau öffnen" : portfolio.title}</span>
      {!previewFailed && (
        <Image
          src={previewImage(portfolio)}
          alt=""
          fill
          unoptimized
          sizes={sizes}
          onError={() => setPreviewFailed(true)}
        />
      )}
    </span>
  );
}
