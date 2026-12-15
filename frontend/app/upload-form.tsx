"use client";

import { ArrowRight, Check, ChevronDown, Folder, Globe, Link2, RefreshCw } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { portfolioPath, previewImage, previewInfo, type Portfolio, type PreviewInfo, type SiteUpload } from "./portfolio";
import { prepareWebsiteUpload, readWebsiteFolder, type WebsiteFolder } from "./website-folder";

type Source = "url" | "folder";

function split(value: FormDataEntryValue | null, separator: string) {
  return String(value ?? "").split(separator).map((item) => item.trim()).filter(Boolean);
}

function websiteAddress(input: string) {
  const text = input.trim();
  const invalid = new Error("Gib eine öffentliche Website-Adresse ein, zum Beispiel 4rifi.ch.");
  if (!text || /\s|\\/.test(text)) throw invalid;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : "https://" + text);
  } catch {
    throw invalid;
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port
    || !/\.[a-z][a-z0-9-]*$/i.test(url.hostname) || url.href.length > 2048) throw invalid;
  return url;
}

async function registerSite(source: URL | WebsiteFolder | null) {
  if (!source) throw new Error("Wähle zuerst deinen Website-Ordner aus.");
  const linked = source instanceof URL;
  const body = linked ? JSON.stringify({ url: source.href }) : await prepareWebsiteUpload(source);
  const response = await fetch("/api/sites", {
    method: "POST",
    headers: { "x-gallery-action": "1", ...(linked && { "content-type": "application/json" }) },
    body,
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    if (response.status === 429) throw new Error("Dein Limit für neue URLs innerhalb von 24 Stunden ist erreicht. Versuche es später erneut.");
    if (response.status === 401) throw new Error("Deine Sitzung ist abgelaufen. Melde dich erneut an.");
    if (response.status === 400 || response.status === 413) {
      throw new Error(linked ? "Diese Adresse ist nicht zulässig. Verwende eine öffentliche Website."
        : "Prüfe die Dateigrösse und die index.html deines Exports.");
    }
    throw new Error("Die Website konnte nicht hinzugefügt werden. Versuche es erneut.");
  }
  return await response.json() as SiteUpload;
}

export function UploadForm({ foldersEnabled }: Readonly<{ foldersEnabled: boolean }>) {
  const router = useRouter();
  const [source, setSource] = useState<Source>("url");
  const [address, setAddress] = useState("");
  const [folder, setFolder] = useState<WebsiteFolder | null>(null);
  const [upload, setUpload] = useState<SiteUpload | null>(null);
  const [preview, setPreview] = useState<PreviewInfo | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"preview" | "publish" | null>(null);
  const [failed, setFailed] = useState(false);
  const linked = source === "url";

  function resetSite() {
    setUpload(null);
    setPreview(null);
    setFailed(false);
    setError("");
  }

  function changeSource(next: Source) {
    if (source === next) return;
    setSource(next);
    resetSite();
  }

  function selectFolder(files: FileList | null) {
    if (!files?.length) return;
    resetSite();
    try {
      setFolder(readWebsiteFolder(files));
    } catch (problem) {
      setFolder(null);
      setError(problem instanceof Error ? problem.message : "Der Website-Ordner konnte nicht geöffnet werden.");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const preparing = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "preview";
    const tags = split(fields.get("tags"), ",");
    const socialLinks = split(fields.get("socialLinks"), "\n");
    setError("");
    if (!preparing && (tags.length > 6 || tags.some((tag) => tag.length > 24) || socialLinks.length > 5)) {
      setError("Verwende bis zu 6 Tags mit je 24 Zeichen und bis zu 5 Social-Links.");
      return;
    }
    if (!preparing && !linked && !title.trim()) {
      setError("Gib einen Titel für deine Website ein.");
      return;
    }
    setBusy(preparing ? "preview" : "publish");
    try {
      const url = linked ? websiteAddress(address) : null;
      const site = upload ?? await registerSite(url ?? folder);
      setUpload(site);
      if (preparing) {
        setFailed(false);
        try {
          const info = await previewInfo(site);
          setPreview(info);
        } catch {
          setFailed(true);
        }
        setBusy(null);
        return;
      }

      const response = await fetch("/api/portfolios", {
        method: "POST",
        headers: { "x-gallery-action": "1", "content-type": "application/json" },
        body: JSON.stringify({
          siteId: site.siteId,
          title: title.trim() || preview?.title || url?.hostname.slice(0, 80),
          description: fields.get("description"),
          tags,
          socialLinks,
          repositoryUrl: fields.get("repositoryUrl"),
          originalUrl: url?.href ?? fields.get("originalUrl"),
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
      setBusy(null);
    }
  }

  const fallbackTitle = linked && upload ? new URL(upload.siteUrl).hostname : "";
  const label = title.trim() || preview?.title || fallbackTitle;
  return (
    <form className="upload-form" aria-busy={!!busy} onSubmit={(event) => void submit(event)}>
      <fieldset className="submission-fields" disabled={!!busy} aria-label="Website und Projektdetails">
        <div className="form-source">
          {foldersEnabled && <div className="source-switch" role="group" aria-label="Quelle der Website">
            <button type="button" aria-pressed={linked} onClick={() => changeSource("url")}><Link2 /> URL</button>
            <button type="button" aria-pressed={!linked} onClick={() => changeSource("folder")}><Folder /> Ordner</button>
          </div>}
          {linked ? (
            <label className="address-field">Website-URL
              <input type="text" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false}
                aria-describedby="source-hint" placeholder="deine-website.ch" required maxLength={2048} value={address}
                onChange={(event) => { setAddress(event.target.value); resetSite(); }} />
            </label>
          ) : (
            <label className="folder-picker">
              <Folder size={25} />
              <strong>{folder?.name ?? "Website-Ordner auswählen"}</strong>
              <span id="folder-picker-info">{folder ? "Dateien im Ordner · " + folder.files.length : "Exportordner mit index.html · bis 48 MiB"}</span>
              <input type="file" ref={(input) => { if (input) input.webkitdirectory = true; }}
                aria-label="Website-Ordner auswählen" aria-describedby="folder-picker-info source-hint"
                onChange={(event) => { selectFolder(event.currentTarget.files); event.currentTarget.value = ""; }} />
            </label>
          )}
          <p className="source-hint" id="source-hint">{linked
            ? "Die vollständige URL wird sichtbar. Verwende nur öffentliche Links."
            : "Beim Laden der Vorschau wird der Ordner bereits übertragen."}</p>
        </div>

        <section className="draft" data-empty={!preview && !failed && busy !== "preview"} aria-label="Galerievorschau">
          <div className="draft-frame">
            {preview && upload && !failed ? (
              <Image src={previewImage(upload)} alt="Vorschaubild der Website" unoptimized fill onError={() => setFailed(true)} />
            ) : (
              <div className="draft-placeholder" role="status">
                <Globe size={34} strokeWidth={1.2} />
                {busy === "preview" ? "Vorschau wird gerendert …" : failed
                  ? "Das Bild konnte nicht geladen werden. Du kannst trotzdem veröffentlichen."
                  : "Hier erscheint deine Vorschau."}
              </div>
            )}
          </div>
          <div className="draft-caption">
            <strong>{label || "Galerievorschau"}</strong>
            {preview && !failed ? <span><Check /> Bereit</span> : (
              <button type="submit" value="preview" formNoValidate className="button button-secondary" disabled={!!busy}>
                {failed && <RefreshCw />} {failed ? "Erneut laden" : "Vorschau laden"}
              </button>
            )}
          </div>
          {preview && linked && !preview.embeddable && <p>Diese Website erlaubt keine Einbettung. Die Galerie zeigt das Bild mit einem Direktlink.</p>}
        </section>

        <div className="project-fields">
          <div className="form-grid">
            <label>Titel
              <input name="title" required={!linked} maxLength={80} value={title}
                onChange={(event) => setTitle(event.target.value)} placeholder={preview?.title || fallbackTitle || (linked ? "Automatisch" : "Mein Portfolio")} />
            </label>
            <label>Tags <input name="tags" placeholder="Design, Code" /></label>
            <label className="form-full">Kurzbeschreibung <textarea name="description" rows={2} maxLength={400} placeholder="Was macht die Website besonders?" /></label>
          </div>
          <details className="extra-fields">
            <summary>Links und Design-Prompt <ChevronDown size={17} /></summary>
            <div className="form-grid">
              {!linked && <label className="form-full">Original-Website <input name="originalUrl" type="url" maxLength={2048} placeholder="https://…" /></label>}
              <label className="form-full">Repository <input name="repositoryUrl" type="url" maxLength={2048} placeholder="https://github.com/…" /></label>
              <label className="form-full">Social-Links <textarea name="socialLinks" rows={2} placeholder="Ein Link pro Zeile" /></label>
              <label className="form-full">Design-Prompt <textarea name="prompt" rows={3} maxLength={4000} placeholder="Optionaler Prompt zum Kopieren" /></label>
            </div>
          </details>
          {error && <p role="alert" className="form-error">{error}</p>}
          <div className="form-actions">
            <button type="submit" className="button button-primary" value="publish">
              {busy === "publish" ? "Wird veröffentlicht …" : "Portfolio veröffentlichen"} <ArrowRight />
            </button>
            <button type="button" className="button button-quiet" onClick={() => router.push("/galerie")}>Abbrechen</button>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
