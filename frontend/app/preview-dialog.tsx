"use client";

import { useState } from "react";
import { Dialog } from "./dialog";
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

export function PreviewDialog({ portfolio, onDismiss }: Readonly<{
  portfolio: Portfolio;
  onDismiss: () => void;
}>) {
  const [copyStatus, setCopyStatus] = useState("");

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(portfolio.prompt);
      setCopyStatus("Prompt kopiert.");
    } catch {
      setCopyStatus("Markiere den Prompt, um ihn zu kopieren.");
    }
  }

  return (
    <Dialog className="preview-dialog" titleId="preview-title" onDismiss={onDismiss}>
      <div className="dialog-content">
        <header className="dialog-header">
          <div>
            <p className="dialog-kicker">Live-Vorschau</p>
            <h2 id="preview-title">{portfolio.title}</h2>
          </div>
          <button type="button" className="icon-button" aria-label="Vorschau schliessen" onClick={onDismiss}>×</button>
        </header>
        <div className="preview-layout">
          <div className="preview-browser">
            <div className="browser-toolbar">
              <span className="browser-dots" aria-hidden="true"><i /><i /><i /></span>
              <span>{portfolio.title}</span>
            </div>
            <iframe
              src={portfolio.siteUrl}
              title={"Interaktive Vorschau von " + portfolio.title}
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
            />
          </div>
          <aside className="preview-info" aria-label="Projektinformationen">
            {portfolio.description && <p>{portfolio.description}</p>}
            {portfolio.tags.length > 0 && (
              <ul className="tags" aria-label="Tags">
                {portfolio.tags.map((tag) => <li key={tag}>{tag}</li>)}
              </ul>
            )}
            <a className="button button-primary" href={portfolio.originalUrl || portfolio.siteUrl} target="_blank" rel="noreferrer">
              Website öffnen <span aria-hidden="true">↗</span>
            </a>
            {(portfolio.repositoryUrl || portfolio.socialLinks.length > 0) && (
              <ul className="project-links" aria-label="Repo und Socials">
                {portfolio.repositoryUrl && (
                  <li><a href={portfolio.repositoryUrl} target="_blank" rel="noreferrer">Repository <span aria-hidden="true">↗</span></a></li>
                )}
                {portfolio.socialLinks.map((url) => (
                  <li key={url}><a href={url} target="_blank" rel="noreferrer">{socialLabel(url)} <span aria-hidden="true">↗</span></a></li>
                ))}
              </ul>
            )}
            {portfolio.prompt && (
              <section className="prompt-block" aria-labelledby="prompt-title">
                <h3 id="prompt-title">Design-Prompt</h3>
                <pre>{portfolio.prompt}</pre>
                <button type="button" className="button button-secondary" onClick={() => void copyPrompt()}>Prompt kopieren</button>
                {copyStatus && <p className="copy-status" role="status">{copyStatus}</p>}
              </section>
            )}
          </aside>
        </div>
      </div>
    </Dialog>
  );
}
