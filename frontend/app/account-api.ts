export interface GalleryUser {
  id: string;
  login: string;
  owner: boolean;
}

export interface Session {
  user: GalleryUser | null;
  mode: "github" | "demo" | "disabled";
  foldersEnabled: boolean;
}

export async function mutate(url: string, method: "POST" | "PUT" | "PATCH" | "DELETE", data?: unknown) {
  const response = await fetch(url, {
    method,
    headers: { "x-gallery-action": "1", ...(data ? { "content-type": "application/json" } : {}) },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  if (response.ok) return;
  if (response.status === 401) throw new Error("Deine Sitzung ist abgelaufen. Melde dich erneut an.");
  if (response.status === 403) throw new Error("Für diese Aktion hast du keine Berechtigung oder dein Konto wurde gesperrt.");
  if (response.status === 400) throw new Error("Prüfe Titel, Tags und Links. Verwende vollständige HTTP- oder HTTPS-Adressen.");
  if (response.status === 404 || response.status === 409) throw new Error("Der Eintrag hat sich geändert. Lade die Seite neu.");
  throw new Error("Die Aktion ist fehlgeschlagen. Versuche es erneut.");
}

export function failureMessage(error: unknown) {
  return error instanceof Error && error.name === "Error" ? error.message : "Verbindung unterbrochen. Versuche es erneut.";
}
