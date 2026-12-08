"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PreviewDialog } from "./preview-dialog";
import { UploadDialog } from "./upload-dialog";
import { previewImage, type Portfolio } from "./portfolio";

function PortfolioCard({ portfolio, onOpen }: Readonly<{
  portfolio: Portfolio;
  onOpen: () => void;
}>) {
  const [previewFailed, setPreviewFailed] = useState(false);

  return (
    <article className="portfolio-card">
      <button type="button" className="card-preview" onClick={onOpen} aria-label={"Live-Vorschau von " + portfolio.title + " öffnen"}>
        <span className="card-preview-placeholder">
          <span className="preview-mark" aria-hidden="true">↗</span>
          <span>{previewFailed ? "Live-Vorschau öffnen" : portfolio.title}</span>
        </span>
        {!previewFailed && (
          <Image
            src={previewImage(portfolio.siteId)}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 615px) 100vw, (max-width: 920px) 50vw, 33vw"
            onError={() => setPreviewFailed(true)}
          />
        )}
        <span className="card-action" aria-hidden="true">Live-Vorschau <span>↗</span></span>
      </button>
      <div className="card-info">
        <button className="card-title" type="button" onClick={onOpen}>{portfolio.title}</button>
        {portfolio.tags.length > 0 && (
          <ul className="tags" aria-label="Tags">
            {portfolio.tags.map((tag) => <li key={tag}>{tag}</li>)}
          </ul>
        )}
      </div>
    </article>
  );
}

export function Gallery() {
  const [portfolios, setPortfolios] = useState<Portfolio[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [active, setActive] = useState<Portfolio | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/portfolios", { signal: controller.signal, cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("Gallery unavailable");
        return response.json() as Promise<Portfolio[]>;
      })
      .then(setPortfolios)
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [revision]);

  const entries = portfolios ?? [];
  const tags = [...new Set(entries.flatMap((item) => item.tags))].sort((first, second) => first.localeCompare(second, "de"));
  const keyword = query.trim().toLocaleLowerCase("de-CH");
  const visible = entries.filter((portfolio) => {
    const contents = [portfolio.title, portfolio.description, ...portfolio.tags].join(" ").toLocaleLowerCase("de-CH");
    return (!filter || portfolio.tags.includes(filter)) && contents.includes(keyword);
  });

  function published(portfolio: Portfolio) {
    setPortfolios((current) => [portfolio, ...(current ?? []).filter((item) => item.siteId !== portfolio.siteId)]);
    setRevision((previous) => previous + 1);
    setLoadError(false);
    setUploadOpen(false);
    setQuery("");
    setFilter("");
    setActive(portfolio);
  }

  return (
    <>
      <header className="site-header">
        <div className="shell header-inner">
          <Link className="wordmark" href="/" aria-label="Portfolio-Galerie Startseite">
            <span className="brand-icon" aria-hidden="true"><i /><i /><i /><i /></span>
            Portfolio<span className="wordmark-accent">Galerie</span>
          </Link>
          <button className="button button-primary" type="button" onClick={() => setUploadOpen(true)}>
            <span aria-hidden="true">+</span> Website hochladen
          </button>
        </div>
      </header>

      <main className="shell">
        <section className="hero" aria-labelledby="intro-title">
          <h1 id="intro-title">Portfolios zum <em>Durchklicken<span>.</span></em></h1>
          <p>Entdecke, wie andere ihre Arbeit zeigen. Öffne eine Website in der Vorschau oder teile dein eigenes Portfolio.</p>
        </section>

        <section className="gallery" aria-labelledby="gallery-title">
          <div className="gallery-heading">
            <h2 id="gallery-title">Entdecken</h2>
            <label className="search">
              <span aria-hidden="true">⌕</span>
              <input type="search" aria-label="Portfolios suchen" placeholder="Portfolios suchen" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
          </div>
          {tags.length > 0 && (
            <div className="filter-row" aria-label="Portfolios nach Tag filtern">
              <button type="button" aria-pressed={!filter} onClick={() => setFilter("")}>Alle</button>
              {tags.map((tag) => (
                <button key={tag} type="button" aria-pressed={filter === tag} onClick={() => setFilter(tag)}>{tag}</button>
              ))}
            </div>
          )}

          {loadError ? (
            <div className="empty" role="status">
              <p>Die Galerie konnte nicht geladen werden.</p>
              <button className="button button-secondary" type="button" onClick={() => {
                setLoadError(false);
                setRevision((previous) => previous + 1);
              }}>Erneut laden</button>
            </div>
          ) : portfolios === null ? (
            <div className="empty" role="status">Portfolios werden geladen …</div>
          ) : entries.length === 0 ? (
            <div className="empty">
              <h3>Platz für dein Portfolio</h3>
              <p>Lade einen Website-Export hoch und veröffentliche den ersten Eintrag.</p>
              <button className="button button-primary" type="button" onClick={() => setUploadOpen(true)}>Website hochladen</button>
            </div>
          ) : visible.length === 0 ? (
            <div className="empty">
              <p>Keine Portfolios für diese Suche.</p>
              <button className="button button-secondary" type="button" onClick={() => {
                setQuery("");
                setFilter("");
              }}>Filter zurücksetzen</button>
            </div>
          ) : (
            <div className="portfolio-grid">
              {visible.map((portfolio) => <PortfolioCard key={portfolio.siteId} portfolio={portfolio} onOpen={() => setActive(portfolio)} />)}
            </div>
          )}
        </section>

        <footer className="footer">
          <span>Portfolio-Galerie</span>
          <a href="/monitor">Dienststatus <span aria-hidden="true">↗</span></a>
        </footer>
      </main>
      {uploadOpen && <UploadDialog onDismiss={() => setUploadOpen(false)} onPublished={published} />}
      {active && <PreviewDialog key={active.siteId} portfolio={active} onDismiss={() => setActive(null)} />}
    </>
  );
}
