"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PortfolioPreview } from "./portfolio-preview";
import { UploadDialog } from "./upload-dialog";
import { previewImage, type Portfolio } from "./portfolio";

function PortfolioSearch({ value, onChange }: Readonly<{
  value: string;
  onChange: (value: string) => void;
}>) {
  return (
    <label className="search">
      <span aria-hidden="true">⌕</span>
      <input type="search" aria-label="Portfolios suchen" placeholder="Portfolios suchen" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function PortfolioThumbnail({ portfolio, sizes }: Readonly<{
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

function PortfolioCard({ portfolio, onOpen }: Readonly<{
  portfolio: Portfolio;
  onOpen: () => void;
}>) {
  return (
    <article className="portfolio-card">
      <button type="button" className="card-trigger" onClick={onOpen} aria-label={"Live-Vorschau von " + portfolio.title + " öffnen"}>
        <PortfolioThumbnail portfolio={portfolio} sizes="(max-width: 615px) 100vw, (max-width: 920px) 50vw, 33vw" />
        <span className="card-caption">
          <span className="card-labels">
            <strong className="card-title">{portfolio.title}</strong>
            {portfolio.tags.length > 0 && <span className="card-tags">{portfolio.tags.join(" · ")}</span>}
          </span>
          <span className="card-arrow" aria-hidden="true">↗</span>
        </span>
      </button>
    </article>
  );
}

export function Gallery({ demoPortfolios }: Readonly<{ demoPortfolios?: Portfolio[] }>) {
  const demo = demoPortfolios !== undefined;
  const [portfolios, setPortfolios] = useState<Portfolio[] | null>(demoPortfolios ?? null);
  const [loadError, setLoadError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [active, setActive] = useState<Portfolio | null>(null);
  const galleryTitle = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (demo) return;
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
  }, [demo, revision]);

  const entries = portfolios ?? [];
  const tags = [...new Set(entries.flatMap((item) => item.tags))].sort((first, second) => first.localeCompare(second, "de"));
  const keyword = query.trim().toLocaleLowerCase("de-CH");
  const matches = entries.filter((portfolio) => {
    const contents = [portfolio.title, portfolio.description, ...portfolio.tags].join(" ").toLocaleLowerCase("de-CH");
    return contents.includes(keyword);
  });
  const visible = filter ? matches.filter((portfolio) => portfolio.tags.includes(filter)) : matches;

  function showGallery() {
    if (!active) return;
    setActive(null);
    requestAnimationFrame(() => galleryTitle.current?.focus());
  }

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
          <Link className="wordmark" href="/" aria-label="Portfolio-Galerie Startseite" onClick={showGallery}>
            Portfolio-Galerie
          </Link>
          {demo ? (
            <span className="demo-label">Mini-Demo</span>
          ) : (
            <button className="button button-primary" type="button" onClick={() => setUploadOpen(true)}>
              Website hochladen
            </button>
          )}
        </div>
      </header>

      <main className="shell">
        {active && (
          <div className="preview-workspace">
            <PortfolioPreview key={active.siteId} portfolio={active} onBack={showGallery} />
            <nav className="preview-catalog" aria-label="Portfolio-Auswahl">
              <h2>Entdecken</h2>
              <PortfolioSearch value={query} onChange={setQuery} />
              {matches.length === 0 ? (
                <p className="catalog-empty">Keine Portfolios für diese Suche.</p>
              ) : (
                <ul className="catalog-list">
                  {matches.map((portfolio) => (
                    <li key={portfolio.siteId}>
                      <button
                        className="catalog-entry"
                        type="button"
                        aria-current={portfolio.siteId === active.siteId ? "true" : undefined}
                        onClick={() => setActive(portfolio)}
                      >
                        <PortfolioThumbnail portfolio={portfolio} sizes="96px" />
                        <strong>{portfolio.title}</strong>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </nav>
          </div>
        )}
        {!active && (
          <section className="gallery" aria-labelledby="gallery-title">
            <div className="gallery-heading">
              <h1 id="gallery-title" ref={galleryTitle} tabIndex={-1}>Entdecken</h1>
              <PortfolioSearch value={query} onChange={setQuery} />
            </div>
            {tags.length > 0 && (
              <div className="filter-row" role="group" aria-label="Portfolios nach Tag filtern">
                <button type="button" aria-pressed={!filter} onClick={() => setFilter("")}>Alle</button>
                {tags.map((tag) => (
                  <button key={tag} type="button" aria-pressed={filter === tag} onClick={() => setFilter(tag)}>{tag}</button>
                ))}
              </div>
            )}

            <div className="gallery-results">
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
                  <h2>Platz für dein Portfolio</h2>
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
            </div>
          </section>
        )}

        <footer className="footer">
          {demo ? (
            <>
              <span>Beispiel-Websites</span>
              <a href="https://github.com/4rifi/Portfolio-Galerie#lokal-starten">Vollversion mit Upload <span aria-hidden="true">↗</span></a>
            </>
          ) : (
            <>
              <span>Portfolio-Galerie</span>
              <a href="/monitor">Dienststatus <span aria-hidden="true">↗</span></a>
            </>
          )}
        </footer>
      </main>
      {uploadOpen && <UploadDialog onDismiss={() => setUploadOpen(false)} onPublished={published} />}
    </>
  );
}
