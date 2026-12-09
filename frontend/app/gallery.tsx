"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PortfolioThumbnail } from "./portfolio-thumbnail";
import { portfolioPath, type Portfolio } from "./portfolio";
import { usePortfolioData } from "./use-portfolio-data";

function PortfolioCard({ portfolio }: Readonly<{ portfolio: Portfolio }>) {
  return (
    <article className="portfolio-card">
      <Link
        id={"portfolio-" + portfolio.slug}
        href={portfolioPath(portfolio.slug)}
        className="card-trigger"
        aria-label={"Live-Vorschau von " + portfolio.title + " öffnen"}
      >
        <PortfolioThumbnail portfolio={portfolio} sizes="(max-width: 615px) 100vw, 50vw" />
        <span className="card-caption">
          <strong className="card-title">{portfolio.title}</strong>
          <span className="card-arrow" aria-hidden="true">↗</span>
        </span>
      </Link>
    </article>
  );
}

export function Gallery({ demoPortfolios }: Readonly<{ demoPortfolios?: Portfolio[] }>) {
  const demo = demoPortfolios !== undefined;
  const { result, retry } = usePortfolioData("/api/portfolios", demoPortfolios);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [toolsOpen, setToolsOpen] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    if (result.status === "ready" && anchor.startsWith("portfolio-")) {
      document.getElementById(anchor)?.focus();
    }
  }, [result]);

  const entries = result.status === "ready" ? result.data : [];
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

  return (
    <>
      <header className="site-header">
        <div className="shell header-inner">
          <h1 id="gallery-title" className="wordmark"><Link href="/">Portfolio-Galerie</Link></h1>
          <div className="header-actions">
            <button className="button search-toggle" type="button" aria-expanded={toolsOpen} aria-controls="gallery-controls" onClick={toggleSearch}>
              {keyword || filter ? "Suche aktiv" : "Suche"}
            </button>
            <Link className="button button-primary" href="/hochladen">Website hochladen</Link>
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

      <main className="shell gallery" aria-labelledby="gallery-title">
        {result.status === "loading" ? (
          <div className="empty" role="status">Portfolios werden geladen …</div>
        ) : result.status !== "ready" ? (
          <div className="empty">
            <p role="alert">Die Galerie konnte nicht geladen werden.</p>
            <button className="button button-secondary" type="button" onClick={retry}>Erneut laden</button>
          </div>
        ) : entries.length === 0 ? (
          <div className="empty">
            <h2>Platz für dein Portfolio</h2>
            <p>Lade einen Website-Export hoch und veröffentliche den ersten Eintrag.</p>
            <Link className="button button-primary" href="/hochladen">Website hochladen</Link>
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
            {visible.map((portfolio) => <PortfolioCard key={portfolio.siteId} portfolio={portfolio} />)}
          </div>
        )}
      </main>

      <footer className="shell footer">
        {demo ? (
          <a href="https://github.com/4rifi/Portfolio-Galerie#lokal-starten">Vollversion mit Upload <span aria-hidden="true">↗</span></a>
        ) : (
          <a href="/monitor">Dienststatus <span aria-hidden="true">↗</span></a>
        )}
      </footer>
    </>
  );
}
