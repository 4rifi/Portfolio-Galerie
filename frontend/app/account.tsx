"use client";

import { ArrowUpRight, Ellipsis, LogOut, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { failureMessage, mutate, type Session } from "./account-api";
import { Dashboard } from "./admin/dashboard";
import { UploadForm } from "./upload-form";
import { usePortfolioData } from "./use-portfolio-data";

type Target = "dashboard" | "upload";

const accounts = [
  ["creator", "Creator", "Eigene Websites verwalten"],
  ["owner", "Owner", "Alle Websites und Konten verwalten"],
  ["visitor", "Designer", "Mit einem leeren Konto starten"],
] as const;

function SignIn({ mode, target, refresh }: Readonly<{ mode: Session["mode"]; target: Target; refresh: () => void }>) {
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const next = target === "upload" ? "/hochladen" : "/admin";

  useEffect(() => {
    const login = new URLSearchParams(window.location.search).get("login");
    if (!login) return;
    const message = login === "blocked" ? "Dein Konto wurde gesperrt." : "Die Anmeldung wurde abgebrochen oder ist abgelaufen.";
    const timer = setTimeout(() => {
      window.history.replaceState(window.history.state, "", next);
      setError(message);
    }, 0);
    return () => clearTimeout(timer);
  }, [next]);

  async function choose(account: string) {
    setPending(account);
    setError("");
    try {
      await mutate("/api/auth/demo", "POST", { account });
      refresh();
    } catch (error) {
      setError(failureMessage(error));
      setPending("");
    }
  }

  return (
    <section className="sign-in" aria-label="Anmeldung">
      <div className="sign-in-copy">
        <span className="eyebrow">{mode === "demo" ? "Lokale Demo" : "Portfolio-Galerie"}</span>
        {target === "dashboard" ? <h1>Dein <em>Konto</em></h1> : <h2>Zuerst anmelden</h2>}
        <p>{mode === "demo" ? "Wähle ein Testkonto. Über «Abmelden» kannst du die Rolle wechseln."
          : mode === "disabled" ? "Die GitHub-Anmeldung ist hier noch nicht eingerichtet. Die Galerie kannst du frei erkunden."
          : "Melde dich mit GitHub an, um deine Websites zu veröffentlichen und zu verwalten."}</p>
      </div>
      <div className="sign-in-options">
        {mode === "demo" && accounts.map(([id, label, hint]) => (
          <button key={id} className="account-choice" type="button" disabled={!!pending} onClick={() => void choose(id)}>
            <span><strong>{label}</strong><small>{hint}</small></span>
            {pending === id ? <Ellipsis size={20} /> : <ArrowUpRight size={20} />}
          </button>
        ))}
        {mode === "github" && (
          <a className="button button-primary" href={"/api/auth/github?next=" + encodeURIComponent(next)}>
            Mit GitHub anmelden <ArrowUpRight size={17} />
          </a>
        )}
        {mode === "disabled" && <Link href="/galerie" className="button button-primary">Galerie öffnen <ArrowUpRight size={17} /></Link>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    </section>
  );
}

export function AccountPage({ target }: Readonly<{ target: Target }>) {
  const { result, retry } = usePortfolioData<Session>("/api/auth/session");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    setProblem("");
    try {
      await mutate("/api/auth/logout", "POST");
      window.location.replace("/admin");
    } catch (error) {
      setProblem(failureMessage(error));
      setBusy(false);
    }
  }

  if (result.status === "loading") return <p className="empty" role="status">Konto wird geladen …</p>;
  if (result.status !== "ready") return (
    <div className="empty"><p role="alert">Dein Konto ist gerade nicht erreichbar.</p>
      <button className="button button-secondary" onClick={retry}>Erneut laden</button></div>
  );
  const { user, mode, foldersEnabled } = result.data;
  if (!user) return <SignIn target={target} mode={mode} refresh={retry} />;
  if (target === "upload") return (
    <>
      <UploadForm foldersEnabled={foldersEnabled} />
      <Link className="button button-quiet account-return" href="/admin">{user.login} · Zur Verwaltung <ArrowUpRight size={15} /></Link>
    </>
  );
  return (
    <>
      <div className="management-head">
        <div>
          <span className="eyebrow">{user.login} · {mode === "demo" ? "Lokale Demo" : user.owner ? "Owner" : "Mitglied"}</span>
          <h1>{user.owner ? <>Galerie <em>verwalten</em></> : <>Meine <em>Websites</em></>}</h1>
        </div>
        <div className="management-actions">
          <button type="button" className="button button-quiet" disabled={busy} onClick={() => void signOut()}>
            <LogOut size={16} /> Abmelden
          </button>
          <Link className="button button-primary" href="/hochladen"><Plus size={17} /> Website hinzufügen</Link>
        </div>
      </div>
      {problem && <p className="form-error" role="alert">{problem}</p>}
      <Dashboard user={user} />
    </>
  );
}
