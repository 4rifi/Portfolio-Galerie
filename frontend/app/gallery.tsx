"use client";

import { ArrowUpRight, Bookmark, Grid2X2, Grid3X3, Plus, Search, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BookmarkButton, useBookmarks } from "./bookmarks";
import { GalleryHeader } from "./gallery-header";
import { PortfolioThumbnail } from "./portfolio-thumbnail";
import { portfolioPath, type Portfolio } from "./portfolio";
import { usePortfolioData } from "./use-portfolio-data";

function PortfolioCard({ portfolio }: Readonly<{ portfolio: Portfolio }>) {
  const caption = portfolio.linked
    ? new URL(portfolio.siteUrl).hostname.replace(/^www\./, "")
    : portfolio.tags.filter((tag) => tag !== "Beispiel").slice(0, 2).join(" · ");
  return (
    <article className="portfolio-card">
      <Link id={"portfolio-" + portfolio.slug} href={portfolioPath(portfolio.slug)}
        className="card-trigger" aria-label={"Live-Vorschau von " + portfolio.title + " öffnen"}>
        <PortfolioThumbnail portfolio={portfolio} sizes="(max-width: 615px) 100vw, 50vw" />
        <span className="card-caption">
          <strong className="card-title">{portfolio.title} <ArrowUpRight size={15} /></strong>
          {caption && <span className="card-meta">{caption}</span>}
        </span>
      </Link>
      <BookmarkButton slug={portfolio.slug} title={portfolio.title} />
    </article>
  );
}

export function Gallery({ demoPortfolios, monitoring }: Readonly<{ demoPortfolios?: Portfolio[]; monitoring: boolean }>) {
  const demo = demoPortfolios !== undefined;
  const { result, retry } = usePortfolioData("/api/portfolios", demoPortfolios);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [toolsOpen, setToolsOpen] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [compact, setCompact] = useState(false);
  const saved = useBookmarks();
  const searchInput = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    if (result.status === "ready" && anchor.startsWith("portfolio-")) {
      document.getElementById(anchor)?.focus();
    }
  }, [result]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey && event.target !== searchInput.current) {
        event.preventDefault();
        setToolsOpen(true);
        requestAnimationFrame(() => searchInput.current?.focus());
      }
      if (event.key === "Escape" && toolsOpen) {
        setQuery("");
        setFilter("");
        setToolsOpen(false);
        searchButton.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toolsOpen]);

  const entries = result.status === "ready" ? result.data : [];
  const tags = [...new Set(entries.flatMap((item) => item.tags))].sort((a, b) => a.localeCompare(b, "de"));
  const keyword = query.trim().toLocaleLowerCase("de-CH");
  const visible = entries.filter((portfolio) => {
    if (savedOnly && !saved.has(portfolio.slug)) return false;
    if (filter && !portfolio.tags.includes(filter)) return false;
    const contents = [portfolio.title, portfolio.description, portfolio.originalUrl, ...portfolio.tags].join(" ");
    return contents.toLocaleLowerCase("de-CH").includes(keyword);
  });
  const emptyBookmarks = savedOnly && !entries.some((portfolio) => saved.has(portfolio.slug));
  const gridLabel = compact ? "Grosse Vorschauen" : "Kompaktes Raster";

  function toggleSearch() {
    setToolsOpen(!toolsOpen);
    if (!toolsOpen) requestAnimationFrame(() => searchInput.current?.focus());
  }

  function reset() {
    setQuery("");
    setFilter("");
    setSavedOnly(false);
  }

  return (
    <>
      <GalleryHeader actions={
        <>
          <button type="button" ref={searchButton} className="button button-quiet search-toggle" aria-label="Suche"
            aria-expanded={toolsOpen} aria-controls="gallery-controls" title="Suche (/)" onClick={toggleSearch}>
            <Search size={17} /><span>{keyword || filter ? "Suche aktiv" : "Suche"}</span>
          </button>
          <button type="button" className="icon-button" aria-label="Merkliste" title="Merkliste" aria-pressed={savedOnly}
            onClick={() => setSavedOnly(!savedOnly)}><Bookmark size={18} fill={savedOnly ? "currentColor" : "none"} /></button>
          <button type="button" className="icon-button grid-toggle" aria-label={gridLabel} title={gridLabel}
            onClick={() => setCompact(!compact)}>{compact ? <Grid2X2 size={18} /> : <Grid3X3 size={18} />}</button>
          {!demo && (
            <Link className="icon-button account-link" href="/admin" aria-label="Konto und Verwaltung" title="Konto und Verwaltung">
              <UserRound size={18} />
            </Link>
          )}
          <Link className="button button-primary add-site" href="/hochladen" aria-label="Website hinzufügen">
            <Plus size={17} /><span>Website hinzufügen</span>
          </Link>
        </>
      }>
        <div id="gallery-controls" className="shell gallery-controls" role="search" aria-label="Portfolio-Suche" hidden={!toolsOpen}>
          <label className="search">
            <Search size={17} />
            <input ref={searchInput} type="search" aria-label="Portfolios suchen" placeholder="Titel, Domain oder Tag"
              value={query} onChange={(event) => setQuery(event.target.value)} />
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
      </GalleryHeader>

      <main className="shell gallery">
        <h1 className="sr-only">Galerie</h1>
        {(savedOnly || keyword || filter) && (
          <div className="filter-summary">
            <span role="status">{savedOnly ? "Merkliste" : "Treffer"} · {visible.length}</span>
            <button className="button button-quiet" type="button" onClick={reset}>Zurücksetzen <X size={15} /></button>
          </div>
        )}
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
            <Link className="button button-primary" href="/hochladen">Website hinzufügen</Link>
          </div>
        ) : visible.length === 0 ? (
          <div className="empty">
            <h2>{emptyBookmarks ? "Deine Merkliste ist leer" : "Keine Portfolios für diese Suche"}</h2>
            {emptyBookmarks && <p>Mit dem Lesezeichen speicherst du Websites in diesem Browser.</p>}
            <button className="button button-secondary" type="button" onClick={reset}>Alle Websites anzeigen</button>
          </div>
        ) : (
          <div className="portfolio-grid" data-compact={compact}>
            {visible.map((portfolio) => <PortfolioCard key={portfolio.siteId} portfolio={portfolio} />)}
          </div>
        )}
      </main>
      <footer className="shell footer">
        {!demo && monitoring && <a href="/monitor">Dienststatus <ArrowUpRight /></a>}
        {demo
          ? <a href="https://github.com/4rifi/Portfolio-Galerie#lokal-starten">Vollversion lokal starten <ArrowUpRight /></a>
          : <Link href="/admin">Konto und Verwaltung <ArrowUpRight /></Link>}
      </footer>
    </>
  );
}
