"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { PortfolioPreview } from "./portfolio-preview";
import { UploadDialog } from "./upload-dialog";
import { previewImage, type Portfolio } from "./portfolio";

function PortfolioThumbnail({ portfolio }: Readonly<{
  portfolio: Portfolio;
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
          sizes="(max-width: 615px) 100vw, 50vw"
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
      <button id={"portfolio-" + portfolio.siteId} type="button" className="card-trigger" onClick={onOpen} aria-label={"Live-Vorschau von " + portfolio.title + " öffnen"}>
        <PortfolioThumbnail portfolio={portfolio} />
        <span className="card-caption">
          <strong className="card-title">{portfolio.title}</strong>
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
  const [toolsOpen, setToolsOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [active, setActive] = useState<Portfolio | null>(null);
  const galleryTitle = useRef<HTMLHeadingElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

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

  function toggleSearch() {
    setToolsOpen(!toolsOpen);
    if (!toolsOpen) requestAnimationFrame(() => searchInput.current?.focus());
  }

  function showGallery() {
    if (!active) return;
    const cardId = "portfolio-" + active.siteId;
    setActive(null);
    requestAnimationFrame(() => {
      const card = document.getElementById(cardId);
      (card ?? galleryTitle.current)?.focus();
    });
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
      {!active && (
        <header className="site-header">
          <div className="shell header-inner">
            <h1 id="gallery-title" className="wordmark" ref={galleryTitle} tabIndex={-1}>Portfolio-Galerie</h1>
            <div className="header-actions">
              <button className="button search-toggle" type="button" aria-expanded={toolsOpen} aria-controls="gallery-controls" onClick={toggleSearch}>
                {keyword || filter ? "Suche aktiv" : "Suche"}
              </button>
              {!demo && (
                <button className="button button-primary" type="button" onClick={() => setUploadOpen(true)}>
                  Website hochladen
                </button>
              )}
            </div>
          </div>
          <div id="gallery-controls" className="shell gallery-controls" role="search" aria-label="Portfolio-Suche" hidden={!toolsOpen}>
            <label className="search">
              <span aria-hidden="true">⌕</span>
              <input ref={searchInput} type="search" aria-label="Portfolios suchen" placeholder="Portfolios suchen" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            {tags.length > 0 && (
              <div className="filter-row" role="group" aria-label="Portfolios nach Tag filtern">
                <button type="button" aria-pressed={!filter} onClick={() => setFilter("")}>Alle</button>
                {tags.map((tag) => (
                  <button key={tag} type="button" aria-pressed={filter === tag} onClick={() => setFilter(tag)}>{tag}</button>
                ))}
              </div>
            )}
          </div>
        </header>
      )}

      <main className="shell">
        {active ? (
          <PortfolioPreview key={active.siteId} portfolio={active} onBack={showGallery} />
        ) : (
          <section className="gallery" aria-labelledby="gallery-title">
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
          </section>
        )}
      </main>
      {!active && (
        <footer className="shell footer">
          {demo ? (
            <a href="https://github.com/4rifi/Portfolio-Galerie#lokal-starten">Vollversion mit Upload <span aria-hidden="true">↗</span></a>
          ) : (
            <a href="/monitor">Dienststatus <span aria-hidden="true">↗</span></a>
          )}
        </footer>
      )}
      {uploadOpen && <UploadDialog onDismiss={() => setUploadOpen(false)} onPublished={published} />}
    </>
  );
}
