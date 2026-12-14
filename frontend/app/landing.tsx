"use client";

import { ArrowRight, Plus, Shuffle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GalleryHeader } from "./gallery-header";
import { portfolioPath, type Portfolio } from "./portfolio";
import { PortfolioThumbnail } from "./portfolio-thumbnail";
import { usePortfolioData } from "./use-portfolio-data";

function WelcomeGallery({ loading }: Readonly<{ loading: boolean }>) {
  const [skipped, setSkipped] = useState(false);
  if (skipped && !loading) return null;
  return (
    <div className="gallery-intro" data-loading={loading} aria-hidden={!loading} lang="en"
      onClick={() => setSkipped(true)}>
      <div>
        <p className="intro-welcome">Welcome to the</p>
        <h1>Portfolio Internet <em>Gallery</em></h1>
        <div className="intro-track" aria-hidden="true" />
        {loading && (
          <div className="intro-copy">
            <p className="intro-subtitle">Inspire others. Find inspiration.</p>
            <p className="intro-status" role="status">Getting the gallery ready…</p>
          </div>
        )}
      </div>
    </div>
  );
}

function GalleryWall({ portfolios }: Readonly<{ portfolios: Portfolio[] }>) {
  return (
    <div className="portfolio-wall" data-count={portfolios.length} role="group" aria-label="Galeriewand">
      {portfolios.map((portfolio) => (
        <Link key={portfolio.siteId} href={portfolioPath(portfolio.slug)} className="wall-frame"
          aria-label={"Live-Vorschau von " + portfolio.title + " öffnen"}>
          <PortfolioThumbnail portfolio={portfolio} sizes="(max-width: 780px) 48vw, 30vw" />
        </Link>
      ))}
    </div>
  );
}

export function Landing({ demoPortfolios }: Readonly<{ demoPortfolios?: Portfolio[] }>) {
  const { result, retry } = usePortfolioData("/api/portfolios", demoPortfolios);
  const router = useRouter();
  const welcome = <WelcomeGallery loading={result.status === "loading"} />;
  if (result.status === "loading") return <>{welcome}</>;
  const entries = result.status === "ready" ? result.data : [];

  function openRandom() {
    const portfolio = entries[Math.floor(Math.random() * entries.length)];
    router.push(portfolioPath(portfolio.slug));
  }

  return (
    <>
      {welcome}
      <GalleryHeader actions={entries.length > 1 && (
        <button className="button button-quiet" type="button" onClick={openRandom}>
          <Shuffle size={16} /> Zufällige Website
        </button>
      )} />
      <main className="shell landing">
        <div className="landing-title">
          <h1 lang="en">Portfolio <br />Internet <br /><em>Gallery</em></h1>
          <div className="landing-actions">
            <Link className="button button-primary" href="/galerie">Galerie öffnen <ArrowRight size={18} /></Link>
            <Link className="button button-secondary" href="/hochladen"><Plus size={17} /> Website hinzufügen</Link>
          </div>
        </div>
        {result.status !== "ready" ? (
          <div className="portfolio-wall wall-empty">
            <p role="alert">Die Galeriewand konnte nicht geladen werden.</p>
            <button className="button button-secondary" type="button" onClick={retry}>Erneut laden</button>
          </div>
        ) : entries.length ? (
          <GalleryWall portfolios={entries.slice(0, 3)} />
        ) : (
          <div className="portfolio-wall wall-empty">
            <p>Hier erscheint dein veröffentlichtes Portfolio.</p>
          </div>
        )}
      </main>
    </>
  );
}
