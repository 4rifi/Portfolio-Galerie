"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Portfolio } from "./portfolio";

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

export function PortfolioPreview({ portfolio }: Readonly<{ portfolio: Portfolio }>) {
  const title = useRef<HTMLHeadingElement>(null);
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    title.current?.focus();
  }, []);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(portfolio.prompt);
      setCopyStatus("Prompt kopiert.");
    } catch {
      setCopyStatus("Markiere den Prompt, um ihn zu kopieren.");
    }
  }

  return (
    <section className="portfolio-preview" aria-labelledby="preview-title">
      <header className="preview-heading">
        <Link className="preview-back" href={"/galerie#portfolio-" + portfolio.slug}>
          <span aria-hidden="true">←</span> Zur Galerie
        </Link>
        <h1 id="preview-title" ref={title} tabIndex={-1}>{portfolio.title}</h1>
        <a className="button button-secondary" href={portfolio.originalUrl || portfolio.siteUrl} target="_blank" rel="noreferrer">
          Website öffnen <span aria-hidden="true">↗</span>
        </a>
      </header>

      <div className="preview-browser">
        <iframe
          src={portfolio.siteUrl}
          title={"Interaktive Vorschau von " + portfolio.title}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
        />
      </div>

      {(portfolio.repositoryUrl || portfolio.socialLinks.length > 0 || portfolio.prompt) && (
        <ul className="preview-actions" aria-label="Projektlinks und Design-Prompt">
          {portfolio.repositoryUrl && (
            <li><a className="button button-secondary" href={portfolio.repositoryUrl} target="_blank" rel="noreferrer">Repository <span aria-hidden="true">↗</span></a></li>
          )}
          {portfolio.socialLinks.map((url) => (
            <li key={url}><a className="button button-secondary" href={url} target="_blank" rel="noreferrer">{socialLabel(url)} <span aria-hidden="true">↗</span></a></li>
          ))}
          {portfolio.prompt && (
            <li><button className="button button-secondary" type="button" onClick={() => void copyPrompt()}>Prompt kopieren</button></li>
          )}
        </ul>
      )}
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
