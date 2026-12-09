"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { portfolioPath, type Portfolio, type SiteUpload } from "./portfolio";
import { prepareWebsiteUpload, readWebsiteFolder, type WebsiteFolder } from "./website-folder";

function split(value: FormDataEntryValue | null, separator: string) {
  return String(value ?? "").split(separator).map((item) => item.trim()).filter(Boolean);
}

export function UploadForm() {
  const router = useRouter();
  const [folder, setFolder] = useState<WebsiteFolder | null>(null);
  const [siteUpload, setSiteUpload] = useState<SiteUpload | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function selectFolder(files: FileList | null) {
    if (!files?.length) return;
    setSiteUpload(null);
    try {
      setFolder(readWebsiteFolder(files));
      setError("");
    } catch (problem) {
      setFolder(null);
      setError(problem instanceof Error ? problem.message : "Der Website-Ordner konnte nicht geöffnet werden.");
    }
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!folder || busy) {
      if (!folder) setError("Wähle zuerst deinen Website-Ordner aus.");
      return;
    }

    const fields = new FormData(event.currentTarget);
    const tags = split(fields.get("tags"), ",");
    const socialLinks = split(fields.get("socialLinks"), "\n");
    if (tags.length > 6 || tags.some((tag) => tag.length > 24) || socialLinks.length > 5) {
      setError("Verwende bis zu 6 Tags mit je 24 Zeichen und bis zu 5 Social-Links.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      let upload = siteUpload;
      if (!upload) {
        const archive = await prepareWebsiteUpload(folder);
        const response = await fetch("/api/sites", {
          method: "POST",
          body: archive,
          signal: AbortSignal.timeout(20_000),
        });
        if (!response.ok) {
          throw new Error(response.status === 400
            ? "Der Ordner konnte nicht verarbeitet werden. Prüfe den Website-Export."
            : "Die Website konnte nicht hochgeladen werden.");
        }
        upload = await response.json() as SiteUpload;
        setSiteUpload(upload);
      }

      const response = await fetch("/api/portfolios", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          siteId: upload.siteId,
          title: fields.get("title"),
          description: fields.get("description"),
          tags,
          socialLinks,
          repositoryUrl: fields.get("repositoryUrl"),
          originalUrl: fields.get("originalUrl"),
          prompt: fields.get("prompt"),
        }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) {
        throw new Error(response.status === 400
          ? "Prüfe Titel, Tags und Links. Links brauchen eine vollständige HTTP- oder HTTPS-Adresse."
          : "Dein Portfolio konnte nicht veröffentlicht werden. Versuche es erneut.");
      }
      const portfolio = await response.json() as Portfolio;
      router.replace(portfolioPath(portfolio.slug));
    } catch (problem) {
      setError(problem instanceof Error && problem.name === "Error"
        ? problem.message
        : "Die Verbindung ist abgebrochen. Versuche es erneut.");
      setBusy(false);
    }
  }

  return (
    <form className="upload-form" aria-busy={busy} onSubmit={(event) => void publish(event)}>
      <label className="folder-picker">
        <span className="upload-icon" aria-hidden="true">↑</span>
        <strong>{folder?.name ?? "Website-Ordner auswählen"}</strong>
        <span id="folder-picker-info">{folder ? "Dateien im Ordner · " + folder.files.length : "Wähle den Exportordner mit index.html"}</span>
        <input
          type="file"
          ref={(input) => {
            if (input) input.webkitdirectory = true;
          }}
          aria-label="Website-Ordner auswählen"
          aria-describedby="folder-picker-info"
          disabled={busy}
          onChange={(event) => {
            selectFolder(event.currentTarget.files);
            event.currentTarget.value = "";
          }}
        />
      </label>
      <div className="form-grid">
        <label>Titel <input name="title" required maxLength={80} placeholder="Mein Portfolio" disabled={busy} /></label>
        <label>Tags <input name="tags" placeholder="Webdesign, Interaktiv" disabled={busy} /></label>
        <label className="form-full">Kurzbeschreibung <textarea name="description" rows={2} maxLength={400} disabled={busy} /></label>
        <label>Original-Website <input name="originalUrl" type="url" maxLength={2048} placeholder="https://…" disabled={busy} /></label>
        <label>Repository <input name="repositoryUrl" type="url" maxLength={2048} placeholder="https://github.com/…" disabled={busy} /></label>
        <label className="form-full">Social-Links <textarea name="socialLinks" rows={2} placeholder="Ein Link pro Zeile" disabled={busy} /></label>
        <label className="form-full">Design-Prompt <textarea name="prompt" rows={3} maxLength={4000} placeholder="Optionaler Prompt zum Kopieren" disabled={busy} /></label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button type="button" className="button button-secondary" disabled={busy} onClick={() => router.push("/galerie")}>Abbrechen</button>
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Wird veröffentlicht …" : "Portfolio veröffentlichen"}
        </button>
      </div>
    </form>
  );
}
