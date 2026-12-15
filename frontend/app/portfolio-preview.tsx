"use client";

import { ArrowLeft, ArrowUpRight, Copy, Globe, Image as Picture, Link2, Monitor, Settings2, Smartphone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BookmarkButton } from "./bookmarks";
import { previewImage, previewInfo, type Portfolio } from "./portfolio";

function socialLabel(url: string) {
  const host = new URL(url).hostname.replace(/^www\./, "");
  const labels: Record<string, string> = {
    "github.com": "GitHub",
    "instagram.com": "Instagram",
    "linkedin.com": "LinkedIn",
    "x.com": "X",
    "mastodon.social": "Mastodon",
  };
  return labels[host] ?? host;
}

type View = "loading" | "live" | "picture" | "blocked" | "unavailable";

export function PortfolioPreview({ portfolio }: Readonly<{ portfolio: Portfolio }>) {
  const title = useRef<HTMLHeadingElement>(null);
  const [copyStatus, setCopyStatus] = useState("");
  const [narrow, setNarrow] = useState(false);
  const [view, setView] = useState<View>(portfolio.linked ? "loading" : "live");
  const direct = portfolio.originalUrl || portfolio.siteUrl;
  const canToggle = portfolio.linked && (view === "live" || view === "picture");
  const toggleLabel = view === "live" ? "Vorschaubild anzeigen" : "Live-Website anzeigen";
  const widthLabel = narrow ? "Volle Breite" : "Smartphone-Ansicht";

  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    if (!portfolio.linked) return;
    const controller = new AbortController();
    void previewInfo(portfolio, controller.signal)
      .then((info) => {
        if (!controller.signal.aborted) setView(info.embeddable ? "live" : "blocked");
      })
      .catch(() => {
        if (!controller.signal.aborted) setView("unavailable");
      });
    return () => controller.abort();
  }, [portfolio]);

  async function copy(kind: "link" | "prompt") {
    const value = kind === "prompt" ? portfolio.prompt : window.location.origin + window.location.pathname;
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus(kind === "prompt" ? "Prompt kopiert." : "Galerielink kopiert.");
    } catch {
      setCopyStatus(kind === "prompt" ? "Markiere den Prompt, um ihn zu kopieren." : value);
    }
  }

  return (
    <section className="portfolio-preview" aria-labelledby="preview-title">
      <header className="preview-heading">
        <Link className="preview-back" href={"/galerie#portfolio-" + portfolio.slug}>
          <ArrowLeft size={17} /> Zur Galerie
        </Link>
        <h1 id="preview-title" ref={title} tabIndex={-1}>{portfolio.title}</h1>
        <div className="header-actions">
          <BookmarkButton slug={portfolio.slug} title={portfolio.title} />
          {canToggle && (
            <button type="button" className="icon-button" aria-label={toggleLabel} title={toggleLabel}
              onClick={() => setView(view === "live" ? "picture" : "live")}>
              {view === "live" ? <Picture size={18} /> : <Globe size={18} />}
            </button>
          )}
          {view === "live" && (
            <button type="button" className="icon-button width-toggle" aria-label={widthLabel} title={widthLabel}
              onClick={() => setNarrow(!narrow)}>
              {narrow ? <Monitor size={18} /> : <Smartphone size={18} />}
            </button>
          )}
          <a className="button button-primary" href={direct} target="_blank" rel="noreferrer">
            Website öffnen <ArrowUpRight size={16} />
          </a>
        </div>
      </header>
      <div className="preview-browser" data-narrow={narrow && view === "live"}>
        {view === "live" && (
          <iframe src={portfolio.siteUrl} title={"Interaktive Vorschau von " + portfolio.title}
            sandbox="allow-scripts" referrerPolicy="no-referrer" />
        )}
        {view === "loading" && <div className="empty" role="status">Vorschau wird geladen …</div>}
        {view === "unavailable" && (
          <div className="empty">
            <Globe size={28} />
            <p>Die Vorschau ist gerade nicht verfügbar.</p>
            <a href={direct} target="_blank" rel="noreferrer" className="button button-secondary">
              {new URL(direct).hostname} öffnen <ArrowUpRight size={16} />
            </a>
          </div>
        )}
        {(view === "blocked" || view === "picture") && (
          <a className="linked-picture" href={direct} target="_blank" rel="noreferrer">
            <span>{view === "blocked" ? "Diese Website erlaubt keine Einbettung." : "Vorschaubild"} Original öffnen <ArrowUpRight size={15} /></span>
            <Image src={previewImage(portfolio)} alt={"Vorschaubild von " + portfolio.title}
              width={1280} height={800} unoptimized onError={() => setView("unavailable")} />
          </a>
        )}
      </div>
      <ul className="preview-actions" aria-label="Projektlinks und Design-Prompt">
        {portfolio.canManage && (
          <li><Link className="button button-secondary" href={"/admin#entry-" + portfolio.slug}>
            <Settings2 size={16} /> Eintrag verwalten
          </Link></li>
        )}
        <li><button className="button button-secondary" type="button" onClick={() => void copy("link")}>
          <Link2 size={16} /> Galerielink kopieren
        </button></li>
        {portfolio.repositoryUrl && (
          <li><a className="button button-secondary" href={portfolio.repositoryUrl} target="_blank" rel="noreferrer">
            Repository <ArrowUpRight size={15} />
          </a></li>
        )}
        {portfolio.socialLinks.map((url) => (
          <li key={url}><a className="button button-secondary" href={url} target="_blank" rel="noreferrer">
            {socialLabel(url)} <ArrowUpRight size={15} />
          </a></li>
        ))}
        {portfolio.prompt && (
          <li><button className="button button-secondary" type="button" onClick={() => void copy("prompt")}>
            <Copy size={15} /> Prompt kopieren
          </button></li>
        )}
      </ul>
      {copyStatus && <p className="copy-status" role="status">{copyStatus}</p>}
      {(portfolio.description || portfolio.tags.length > 0 || portfolio.prompt) && (
        <div className="preview-info">
          {portfolio.description && <p>{portfolio.description}</p>}
          {portfolio.tags.length > 0 && (
            <ul className="tags" aria-label="Tags">
              {portfolio.tags.map((tag) => <li key={tag}>{tag}</li>)}
            </ul>
          )}
          {portfolio.prompt && (
            <section className="prompt-block" aria-labelledby="prompt-title">
              <h2 id="prompt-title">Design-Prompt</h2>
              <pre>{portfolio.prompt}</pre>
            </section>
          )}
        </div>
      )}
    </section>
  );
}
