"use client";

import { Archive, ArrowUpRight, Check, Eye, EyeOff, Pencil, RotateCcw, Trash2, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { failureMessage, mutate, type GalleryUser } from "../account-api";
import { type Portfolio, portfolioPath } from "../portfolio";
import { PortfolioThumbnail } from "../portfolio-thumbnail";
import { usePortfolioData } from "../use-portfolio-data";

type Entry = {
  portfolio: Portfolio;
  creatorId: string | null;
  creatorLogin: string | null;
  stage: "PUBLIC" | "HIDDEN" | "TRASH";
  blocked: boolean;
  moderated: boolean;
  expiresAt: string | null;
};
type Member = GalleryUser & { blocked: boolean };
type Data = { entries: Entry[]; members: Member[] };
type Tab = "sites" | "hidden" | "trash" | "members";
type Action = { kind: "edit" | "delete" | "restore" | "hide" | "show"; entry: Entry }
  | { kind: "account"; member: Member };

const labels = { sites: "Websites", hidden: "Ausgeblendet", trash: "Papierkorb", members: "Konten" };
const empty = { sites: "Noch keine Websites", hidden: "Keine ausgeblendeten Websites", trash: "Der Papierkorb ist leer", members: "Keine Konten" };
const date = new Intl.DateTimeFormat("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" });

function group(entry: Entry): Tab {
  if (entry.stage === "TRASH") return "trash";
  if (entry.stage === "HIDDEN" || entry.blocked) return "hidden";
  return "sites";
}

function actionInfo(action: Action) {
  switch (action.kind) {
    case "edit": return ["Eintrag bearbeiten", "Änderungen speichern", ""];
    case "delete": return ["Website entfernen?", "In den Papierkorb",
      "Der Eintrag verschwindet sofort aus der Galerie. Du kannst ihn sieben Tage lang wiederherstellen. Danach wird er endgültig gelöscht."
        + (action.entry.portfolio.linked ? " Die externe Website bleibt unverändert." : "")];
    case "restore": return ["Eintrag wiederherstellen?", "Wiederherstellen", action.entry.moderated || action.entry.blocked
      ? "Die Website bleibt zunächst ausgeblendet." : "Die Website ist anschliessend wieder in der Galerie sichtbar."];
    case "hide": return ["Website ausblenden?", "Ausblenden", "Nur ein Owner kann die Seite wieder freigeben."];
    case "show": return ["Website freigeben?", "Freigeben", "Die Website erscheint wieder in der Galerie."];
    case "account": return action.member.blocked
      ? ["Konto entsperren?", "Entsperren", "Das Konto kann sich wieder anmelden. Seine bisher öffentlichen Websites werden erneut sichtbar."]
      : ["Konto sperren?", "Sperren", "Alle Sitzungen dieses Kontos enden sofort. Seine Websites bleiben bis zur Entsperrung verborgen."];
  }
}

function Editor({ portfolio }: Readonly<{ portfolio: Portfolio }>) {
  return (
    <div className="form-grid">
      <label className="form-full">Titel<input name="title" required maxLength={80} defaultValue={portfolio.title} /></label>
      <label className="form-full">Kurzbeschreibung<textarea name="description" rows={2} maxLength={400} defaultValue={portfolio.description} /></label>
      <label className="form-full">Tags<input name="tags" defaultValue={portfolio.tags.join(", ")} placeholder="Bis zu sechs, mit Komma getrennt" /></label>
      <label className="form-full">Repository<input name="repositoryUrl" type="url" maxLength={2048} defaultValue={portfolio.repositoryUrl} /></label>
      {!portfolio.linked && <label className="form-full">Original-Website
        <input name="originalUrl" type="url" maxLength={2048} defaultValue={portfolio.originalUrl} /></label>}
      <label className="form-full">Social-Links<textarea name="socialLinks" rows={2} placeholder="Ein Link pro Zeile"
        defaultValue={portfolio.socialLinks.join("\n")} /></label>
      <label className="form-full">Design-Prompt<textarea name="prompt" rows={3} maxLength={4000} defaultValue={portfolio.prompt} /></label>
    </div>
  );
}

function ActionDialog({ action, close, complete }: Readonly<{ action: Action; close: () => void; complete: (message: string) => void }>) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [heading, confirm, hint] = actionInfo(action);
  const name = action.kind === "account" ? action.member.login : action.entry.portfolio.title;

  useEffect(() => {
    const element = ref.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setProblem("");
    try {
      if (action.kind === "account") {
        await mutate("/api/manage/users/" + encodeURIComponent(action.member.id), "PATCH", { blocked: !action.member.blocked });
        complete(name + (action.member.blocked ? " wurde entsperrt." : " wurde gesperrt."));
        return;
      }
      const portfolio = action.entry.portfolio;
      const path = "/api/portfolios/" + encodeURIComponent(portfolio.slug);
      if (action.kind === "edit") {
        const split = (key: string, delimiter: string) => String(fields.get(key) ?? "").split(delimiter).map((text) => text.trim()).filter(Boolean);
        await mutate(path, "PUT", {
          siteId: portfolio.siteId, title: fields.get("title"), description: fields.get("description"),
          tags: split("tags", ","), socialLinks: split("socialLinks", "\n"),
          repositoryUrl: fields.get("repositoryUrl"), originalUrl: fields.get("originalUrl"), prompt: fields.get("prompt"),
        });
        complete("Änderungen gespeichert.");
      } else {
        if (action.kind === "delete") await mutate(path, "DELETE");
        else await mutate(path, "PATCH", { action: action.kind });
        const result = { delete: "liegt im Papierkorb.", restore: "wurde wiederhergestellt.", hide: "ist ausgeblendet.", show: "ist freigegeben." };
        complete(name + " " + result[action.kind]);
      }
    } catch (error) {
      setProblem(failureMessage(error));
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} className="management-dialog" aria-labelledby="action-heading"
      onCancel={(event) => { event.preventDefault(); if (!busy) close(); }}>
      <form onSubmit={(event) => void submit(event)} aria-busy={busy}>
        <div className="dialog-heading">
          <h2 id="action-heading">{heading}</h2>
          <button type="button" className="icon-button" aria-label="Schliessen" onClick={close} disabled={busy}><X size={19} /></button>
        </div>
        {action.kind === "edit" ? <Editor portfolio={action.entry.portfolio} /> : (
          <div className="dialog-hint"><strong>{name}</strong><p>{hint}</p></div>
        )}
        {problem && <p className="form-error" role="alert">{problem}</p>}
        <div className="form-actions">
          <button type="submit" disabled={busy} className="button button-primary">{busy ? "Wird gespeichert …" : confirm}</button>
          <button type="button" disabled={busy} className="button button-quiet" onClick={close}>Abbrechen</button>
        </div>
      </form>
    </dialog>
  );
}

function WebsiteRow({ entry, owner, act }: Readonly<{ entry: Entry; owner: boolean; act: (action: Action) => void }>) {
  const { portfolio, creatorLogin, blocked, stage, moderated, expiresAt } = entry;
  const accessible = group(entry) === "sites";
  const locked = moderated && !owner;
  const trashed = stage === "TRASH";
  const heading = <><strong>{portfolio.title}</strong>{accessible && <ArrowUpRight size={16} />}</>;
  const path = portfolioPath(portfolio.slug);
  return (
    <li id={"entry-" + portfolio.slug} className="management-row" tabIndex={-1}>
      {accessible ? (
        <Link href={path} className="managed-picture" tabIndex={-1} aria-hidden="true">
          <PortfolioThumbnail portfolio={portfolio} sizes="160px" />
        </Link>
      ) : (
        <span className="managed-placeholder" aria-hidden="true">{trashed ? <Archive /> : <EyeOff />}</span>
      )}
      <div className="row-description">
        {accessible ? <Link href={path} className="managed-title">{heading}</Link> : <span className="managed-title">{heading}</span>}
        <span>{owner && (creatorLogin ?? "Lokaler Import") + " · "}{portfolio.linked ? new URL(portfolio.siteUrl).hostname : "Ordner"}</span>
        {trashed && expiresAt ? <small>Wiederherstellbar bis {date.format(new Date(expiresAt))}</small>
          : <small>{blocked ? "Konto gesperrt" : moderated ? "Durch Owner ausgeblendet" : date.format(new Date(portfolio.publishedAt))}</small>}
      </div>
      <div className="row-actions">
        {locked ? <span>Durch Owner verwaltet</span> : trashed ? (
          <button type="button" className="button button-secondary" onClick={() => act({ kind: "restore", entry })}>
            <RotateCcw size={16} /> Wiederherstellen
          </button>
        ) : (
          <>
            <button type="button" className="button button-quiet" onClick={() => act({ kind: "edit", entry })}>
              <Pencil size={15} /> Bearbeiten
            </button>
            {owner && !blocked && (
              <button type="button" className="button button-quiet" onClick={() => act({ kind: accessible ? "hide" : "show", entry })}>
                {accessible ? <><EyeOff size={16} /> Ausblenden</> : <><Eye size={16} /> Freigeben</>}
              </button>
            )}
            <button className="icon-button" type="button" title="In den Papierkorb" aria-label={portfolio.title + " entfernen"}
              onClick={() => act({ kind: "delete", entry })}><Trash2 size={17} /></button>
          </>
        )}
      </div>
    </li>
  );
}

export function Dashboard({ user }: Readonly<{ user: GalleryUser }>) {
  const { result, retry } = usePortfolioData<Data>("/api/manage");
  const [tab, setTab] = useState<Tab>("sites");
  const [action, setAction] = useState<Action | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (result.status !== "ready" || !location.hash.startsWith("#entry-")) return;
    const entry = document.getElementById(location.hash.slice(1));
    entry?.focus({ preventScroll: true });
    entry?.scrollIntoView({ block: "center" });
  }, [result]);

  if (result.status === "loading") return <p className="empty" role="status">Einträge werden geladen …</p>;
  if (result.status !== "ready") return (
    <div className="empty"><p role="alert">Die Verwaltung ist nicht verfügbar. Prüfe deine Anmeldung.</p>
      <button className="button button-secondary" onClick={() => window.location.reload()}>Neu laden</button></div>
  );
  const { entries, members } = result.data;
  const tabs: Tab[] = ["sites", "hidden", "trash"];
  if (user.owner) tabs.push("members");
  const visible = entries.filter((entry) => group(entry) === tab);

  function finish(text: string) {
    setAction(null);
    setMessage(text);
    retry();
  }

  return (
    <section className="management-body" aria-label="Verwaltung">
      <nav aria-label="Bereiche" className="management-tabs">
        {tabs.map((key) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => { setTab(key); setMessage(""); }}>
            {labels[key]} <span>{key === "members" ? members.length : entries.filter((entry) => group(entry) === key).length}</span>
          </button>
        ))}
      </nav>
      {message && <p className="management-status" role="status"><Check size={15} /> {message}</p>}
      {tab === "members" ? (
        <ul aria-label="Konten">
          {members.map((member) => (
            <li key={member.id} className="member-row">
              <UserRound size={20} />
              <div className="row-description">
                <strong>{member.login}</strong>
                <span>{member.owner ? "Owner" : member.blocked ? "Gesperrt" : "Mitglied"} · {member.id}</span>
              </div>
              {!member.owner && (
                <button type="button" className="button button-secondary" onClick={() => setAction({ kind: "account", member })}>
                  {member.blocked ? "Entsperren" : "Sperren"}
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : visible.length > 0 ? (
        <ul aria-label={labels[tab]}>{visible.map((entry) => (
          <WebsiteRow key={entry.portfolio.siteId} entry={entry} owner={user.owner} act={setAction} />
        ))}</ul>
      ) : <div className="empty"><h2>{empty[tab]}</h2></div>}
      {action && <ActionDialog action={action} close={() => setAction(null)} complete={finish} />}
    </section>
  );
}
