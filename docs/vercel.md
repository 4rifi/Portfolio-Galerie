# Die Galerie auf Vercel

Die Cloud-Konfiguration ist für ein Schulprojekt mit öffentlichen Portfolio-Links gedacht. Der Branch lässt sich mit `npm run demo` vollständig lokal testen. Ein Push allein richtet weder GitHub OAuth noch externen Speicher ein.

## Architektur

```mermaid
flowchart LR
    Visitor[Browser] --> Routing[Vercel]
    Routing -->|Seiten| UI[Next.js]
    Routing -->|API| Portfolio[Portfolio-Service]
    Routing -->|Vorschaubilder| Preview[Preview-Service]
    Portfolio -->|URL registrieren| Website[Website-Service]
    Portfolio -->|Konten, Sitzungen, Einträge| DB[(PostgreSQL)]
    Portfolio -->|Anmeldung| GitHub[GitHub OAuth]
    Portfolio -->|Abgelaufene Bilder löschen| Preview
    Preview -->|Sichtbarkeit prüfen| Portfolio
    Preview -->|PNG und Bildinformationen| Blob[(Private Vercel Blob)]
    Preview -->|Geprüfte Abrufe| Source[Öffentliche Website]
    Visitor -->|Live-Vorschau oder Direktlink| Source
```

[`vercel.json`](../vercel.json) definiert vier [Vercel Services](https://vercel.com/docs/services). Das Frontend verwendet Next.js, die drei Backends verwenden verschiedene Ziele im gemeinsamen [Dockerfile](../Dockerfile). Vercel übernimmt das öffentliche Routing. Private [Service Bindings](https://vercel.com/docs/services/bindings) stellen die internen Adressen zur Laufzeit bereit. Für die Vorführung mit eigenem Gateway, Eureka und Monitoring bleibt der lokale Stack mit sieben Diensten erhalten.

Online nimmt die Galerie ausschliesslich öffentliche URLs an. Die Originalseite bleibt bei ihrem Anbieter. Lokal werden statische Ordner auf einer eigenen Origin ausgeliefert. Für gehostete Ordner bräuchte es zusätzlich einen isolierten Auslieferungsdienst und dauerhaften Dateispeicher.

## Einrichtung für einen Monat

1. Importiere das Repository in deinem persönlichen Vercel-Bereich. Wähle das Repository-Stammverzeichnis mit `vercel.json` und lasse die Build-Befehle der einzelnen Dienste gelten. Prüfe vor dem Import, welcher Branch der Produktion zugeordnet ist. Die Erweiterungen liegen auf `feature/gallery-studio`. Ein Testprojekt kann diesen Branch als Produktionsbranch verwenden, ohne `main` im Repository zu ändern.
2. Lege eine feste HTTPS-Domain für den Test fest. Hinterlege sie ohne abschliessenden Schrägstrich in `GALLERY_PUBLIC_ORIGIN`. Der Browser muss die Galerie über genau diese Adresse aufrufen. Die API vergleicht bei Änderungen den Ursprung der Anfrage mit dieser Einstellung.
3. Verbinde eine eigene PostgreSQL-Datenbank, etwa [Neon im Vercel Marketplace](https://vercel.com/marketplace/neon). Verwende eine Rolle mit Rechten auf das Galerie-Schema. Der Portfolio-Service erstellt die Tabellen und Indizes beim Start aus [schema.sql](../services/portfolio/src/main/resources/schema.sql). Die Java-Anwendung erwartet eine JDBC-Adresse und separate Zugangsdaten. Verwende das [Java-Verbindungsformat](https://neon.com/docs/guides/java) mit [Zertifikats- und Hostnamenprüfung](https://jdbc.postgresql.org/documentation/ssl/).
4. Verbinde einen **privaten** [Vercel-Blob-Speicher](https://vercel.com/docs/vercel-blob/private-storage). Die Vorschau-API prüft die Sichtbarkeit vor jedem Abruf. Ein Speicherausfall führt zum Platzhalter mit Direktlink. Die Browser erhalten keine Blob-Zugangsdaten.
5. [Registriere eine GitHub OAuth App](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app). Verwende die Galerie-Domain als Homepage. Die Callback-Adresse lautet `https://DEINE-DOMAIN/api/auth/github/callback`. Die Galerie verwendet den [Authorization Code Flow mit PKCE](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps). Sie braucht keine Berechtigung für private Repositories.
6. Hinterlege die Werte aus der Tabelle in den Vercel-Projekteinstellungen. Verwende je Umgebung eigene Datenbanken, Blob-Speicher, Schlüssel und OAuth-Konfigurationen. Stelle sicher, dass nicht vertrauenswürdige Preview-Branches keinen Zugriff auf Produktionsdaten haben. Starte anschliessend ein Deployment.
7. Prüfe vor der Freigabe das [Ausgabenlimit bei Vercel](https://vercel.com/docs/spend-management) und die Konditionen des Datenbankanbieters. Bei einem zeitlich begrenzten Projekt nach Abschluss die Ressourcen, den OAuth-Zugriff und das Abo einzeln überprüfen.

## Umgebungsvariablen

[.env.example](../.env.example) enthält leere Felder. Trage Geheimnisse nur in die geschützten Projekteinstellungen ein. Erzeuge `GALLERY_SERVICE_KEY` und `CRON_SECRET` unabhängig voneinander, jeweils mit `openssl rand -hex 32`.

| Variable | Wert für die Cloud |
| --- | --- |
| `GALLERY_PUBLIC_ORIGIN` | Feste HTTPS-Adresse der Galerie, beispielsweise `https://galerie.example.org` |
| `GALLERY_OWNER_IDS` | Mit Kommas getrennte numerische GitHub-IDs. Für das Projektkonto `4rifi` ist das `183061791`. Für einen Fork die eigene ID eintragen. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Client-ID und Secret der OAuth App |
| `GALLERY_JDBC_URL` | Zum Beispiel `jdbc:postgresql://HOST:5432/DB?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory` |
| `GALLERY_DB_USER`, `GALLERY_DB_PASSWORD` | Datenbankrolle und Passwort |
| `BLOB_READ_WRITE_TOKEN` | Verbindung zum privaten Blob-Store |
| `GALLERY_SERVICE_KEY` | Zufälliger gemeinsamer Schlüssel für interne Registrierung und Löschung |
| `CRON_SECRET` | Eigener Schlüssel für den [authentifizierten Bereinigungsjob](https://vercel.com/docs/cron-jobs/manage-cron-jobs) |
| `GALLERY_DAILY_LINK_LIMIT` | Optional. Standardmässig 20 neu registrierte URLs pro Konto und rollenden 24 Stunden. Entwürfe zählen mit. |

`WEBSITE_URL`, `PREVIEW_URL` und `PORTFOLIO_URL` liefert Vercel über die Bindings. Die Container verwenden `PORT`, standardmässig 80. Der Cloud-Betrieb verwendet das Spring-Profil `cloud`. Setze online weder den lokalen Demo-Modus noch die Einstellungen für den Ordner-Upload.

## Rechte und Löschfristen

- Gäste dürfen veröffentlichte Websites sehen. Nach dem GitHub-Login gehören neu erstellte Einträge der angemeldeten GitHub-ID. Das ist keine Prüfung des Eigentums an einer externen Domain.
- Die Sitzung läuft nach sieben Tagen ab. Ein HttpOnly-Cookie enthält einen zufälligen Wert. In der Datenbank liegt dessen SHA-256-Hash. In der Cloud ist das Cookie mit `Secure` und `SameSite=Lax` versehen. Das GitHub-Token wird für den Identitätsabruf verwendet und nicht als Sitzung gespeichert.
- Nur Ersteller oder Owner können einen Eintrag bearbeiten oder entfernen. Beim Bearbeiten bleiben Website-Adresse und Autor fest. Owner können Websites verbergen und Konten sperren. Eine Sperre invalidiert bestehende Sitzungen. Beim Entsperren werden zuvor öffentliche Einträge wieder sichtbar.
- Einträge im Papierkorb bleiben sieben Tage wiederherstellbar. Von einem Owner entfernte fremde Websites bleiben nach der Wiederherstellung verborgen, bis sie freigegeben werden. Unveröffentlichte Entwürfe verfallen nach 24 Stunden.
- Abgelaufene Einträge sind sofort gesperrt. Das Bereinigen läuft lokal stündlich und online täglich um 03.25 Uhr UTC über `/api/cron/cleanup`. Ein Lauf bearbeitet höchstens 50 Einträge. Bei Speicherfehlern sind spätere Versuche möglich. Externe Websites und externe Backups bleiben bestehen.

## Prüfung

`npm run check:cloud` nutzt Docker Compose und ein isoliertes Testnetz ohne öffentliche Ports. Es startet PostgreSQL ohne persistentes Volume und die drei Backend-Images mit fiktiven Testwerten. Den Produktionsdiensten werden keine Zugangsdaten entnommen. Für den Chromium-Test verwendet das Skript das [Playwright-Sicherheitsprofil für Docker](https://playwright.dev/docs/docker) mit geprüfter Prüfsumme.

Der lokale Test prüft den OAuth-Start, eine ungültige Rückkehr, die Berechtigungen einer Testsitzung, die URL-Registrierung, den Papierkorb, den Cron-Zugriff und den Start von Chromium mit Sandbox. Die Blob-Tests verwenden einen simulierten Speicher. Erst ein Live-Test prüft die Vercel-Bindings, einen vollständigen GitHub-Login, das Rendern in der dortigen Laufzeit und echten privaten Blob-Zugriff.

### Abnahme auf der bereitgestellten Domain

- [ ] `/api/auth/session` meldet als Gast `user: null`, `mode: "github"` und `foldersEnabled: false`. Das lokale Rollenmenü ist nicht erreichbar.
- [ ] `/admin` führt über GitHub zurück zur Verwaltung. Das konfigurierte Konto sieht den Bereich **Konten**.
- [ ] Über **Website hinzufügen** eine eigene öffentliche URL testen. Die Vorschau muss nach einem Kaltstart wieder sichtbar sein. Das Original lässt sich direkt öffnen.
- [ ] Als Owner ausblenden und in einem privaten Browserfenster Galerie, Detailseite und Bildadresse neu laden. Die API liefert für den verborgenen Eintrag und sein Bild jeweils 404.
- [ ] Freigabe, Papierkorb und Wiederherstellung prüfen. Den ersten Cron-Lauf und die Verbrauchswerte im Dashboard kontrollieren.
