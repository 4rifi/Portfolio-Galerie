"use client";

import Link from "next/link";
import { portfolioPath, type Portfolio } from "./portfolio";
import { PortfolioThumbnail } from "./portfolio-thumbnail";
import { usePortfolioData } from "./use-portfolio-data";

function WelcomeGallery({ loading }: Readonly<{ loading: boolean }>) {
  return (
    <div className="gallery-intro" data-loading={loading} aria-hidden={!loading} lang="en">
      <div>
        <p className="intro-welcome">Welcome to the</p>
        <h1>Portfolio Internet Gallery</h1>
        {loading && (
          <>
            <p className="intro-subtitle">Inspire others. Find inspiration.</p>
            <p className="intro-status" role="status">Getting the gallery ready…</p>
          </>
        )}
        <div className="intro-track" aria-hidden="true" />
      </div>
    </div>
  );
}

function GalleryWall({ portfolios }: Readonly<{ portfolios: Portfolio[] }>) {
  return (
    <div className="portfolio-wall" data-count={portfolios.length} role="group" aria-label="Galeriewand">
      {portfolios.map((portfolio) => (
        <Link
          key={portfolio.siteId}
          href={portfolioPath(portfolio.slug)}
          className="wall-frame"
          aria-label={"Live-Vorschau von " + portfolio.title + " öffnen"}
        >
          <PortfolioThumbnail portfolio={portfolio} sizes="(max-width: 780px) 48vw, 25vw" />
        </Link>
      ))}
    </div>
  );
}

export function Landing({ demoPortfolios }: Readonly<{ demoPortfolios?: Portfolio[] }>) {
  const { result, retry } = usePortfolioData("/api/portfolios", demoPortfolios);
  const welcome = <WelcomeGallery loading={result.status === "loading"} />;
  if (result.status === "loading") return <>{welcome}</>;
  const featured = result.status === "ready" ? result.data.slice(0, 3) : [];

  return (
    <>
      {welcome}
      <header className="site-header">
        <div className="shell header-inner">
          <Link className="wordmark" href="/">Portfolio-Galerie</Link>
        </div>
      </header>
      <main className="shell landing">
        <div className="landing-title">
          <h1 lang="en">Portfolio Internet Gallery</h1>
          <div className="landing-actions">
            <Link className="button button-primary" href="/galerie">Galerie öffnen</Link>
            <Link className="button button-secondary" href="/hochladen">Website hochladen</Link>
          </div>
        </div>
        {result.status !== "ready" ? (
          <div className="portfolio-wall wall-empty">
            <p role="alert">Die Galeriewand konnte nicht geladen werden.</p>
            <button className="button button-secondary" type="button" onClick={retry}>Erneut laden</button>
          </div>
        ) : featured.length ? (
          <GalleryWall portfolios={featured} />
        ) : (
          <div className="portfolio-wall wall-empty">
            <p>Hier erscheint dein veröffentlichtes Portfolio.</p>
          </div>
        )}
      </main>
    </>
  );
}
