"use client";

import Link from "next/link";
import type { Portfolio } from "./portfolio";
import { PortfolioPreview } from "./portfolio-preview";
import { usePortfolioData } from "./use-portfolio-data";

export function PortfolioDetail({ slug, initialPortfolio }: Readonly<{ slug: string; initialPortfolio?: Portfolio }>) {
  const { result, retry } = usePortfolioData("/api/portfolios/" + encodeURIComponent(slug), initialPortfolio);

  return (
    <main className="shell">
      {result.status === "ready" ? (
        <PortfolioPreview portfolio={result.data} />
      ) : (
        <div className="detail-status">
          <Link href="/galerie" className="preview-back"><span aria-hidden="true">←</span> Zur Galerie</Link>
          {result.status === "loading" ? (
            <p className="empty" role="status">Portfolio wird geladen …</p>
          ) : (
            <div className="empty">
              <h1>{result.status === "missing" ? "Portfolio nicht gefunden" : "Portfolio konnte nicht geladen werden"}</h1>
              {result.status === "error" && (
                <button className="button button-secondary" type="button" onClick={retry}>Erneut laden</button>
              )}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
