# Portfolio-Galerie

Entdecke Portfolio-Websites und probiere sie direkt aus. Nach der Anmeldung reicht eine **öffentliche URL** für ein neues Portfolio. Lokal kannst du auch den Ordner eines statischen Website-Exports auswählen. Jeder Eintrag erhält eine eigene Detailseite mit Direktlink, optionalen Socials, Repository und Design-Prompt.

**[16 Ansichten und Feedbackbogen](docs/design/studio/README.md)** · [Website per URL](docs/website-per-url.md) · [Lokal starten](#lokal-starten) · [Vercel einrichten](docs/vercel.md)

[![Eine gerahmte Website zeigt beim Hover ihre Originalfarben.](frontend/public/studio/images/02-farbe.jpg)](docs/design/studio/README.md)

Im [Abgabeordner für Modul 321](assignment/README.md) findest du die Projektdefinition, die Gruppenmitglieder und die Skizze der sieben Dienste. Zur [ersten Repo-Abgabe](assignment/README.md#erste-repo-abgabe) sind das Tafelbild, die Services und die Pipeline-Skripte direkt verlinkt.

## Mini-Demo

Teste die Suche, die Farbwechsel der Vorschaubilder und die interaktiven Beispiel-Websites. In **Orbit Studio** kannst du eine Unterseite öffnen und den Design-Prompt kopieren. **Signal Works** hat einen Button, der die Farben umkehrt. [Mini-Demo öffnen](https://4rifi.github.io/Portfolio-Galerie/)

Die öffentliche Mini-Demo enthält statische Beispiele. Eigene URLs und Ordner kannst du in der [lokalen Vollversion](#lokal-starten) veröffentlichen. Der Branch `feature/gallery-studio` lässt sich lokal unabhängig vom Stand der öffentlichen Demo testen.

## Designentwürfe

Beim Öffnen der Startseite erscheinen der Willkommensgruss, der Titel und eine schmale Linie. Die kleinen Ladetexte sind sichtbar, solange die Galerie Daten abruft. Danach hängen bis zu drei Vorschaubilder an der Galeriewand. Beim Hover oder Tastaturfokus wechselt das Bild von Grau zu seinen Originalfarben. [Entwürfe zur Seitenstruktur](docs/design/seitenstruktur/README.md)

| Seite | Inhalt |
| --- | --- |
| `/` | Startseite mit Galeriewand und den zwei Einstiegen |
| `/galerie` | Grosse oder kompakte Vorschauen, Suche mit `/`, Tag-Filter und lokale Merkliste |
| `/galerie/[slug]` | Teilbare Portfolio-URL mit interaktiver Website, Direktlink und Projektlinks |
| `/hochladen` | URL eingeben oder Ordner auswählen, Vorschau prüfen und veröffentlichen |
| `/admin` | Eigene Websites bearbeiten, Papierkorb öffnen und als Owner alle Einträge und Konten verwalten |
| `/studio/index.html` | 16 Ideen einzeln bewerten und Feedback kopieren |

- [A · Kartenraster](docs/design/a-kartenraster.png)
- [B · Editorial](docs/design/b-editorial.png)
- [C · Galerie mit Live-Vorschau](docs/design/c-live-vorschau.png)
- [D · Hover mit Originalfarben](docs/design/d-hover-farbvorschau.png)

## Lokal starten

Voraussetzungen sind Java 21, Maven und Node.js ab 22.

```sh
npm ci
npx playwright install chromium
npm run demo
```

Öffne die [Startseite](http://127.0.0.1:3210/). Beim ersten Start erscheinen drei Beispiel-Websites. Öffne die [Verwaltung](http://127.0.0.1:3210/admin) oder das Konto-Symbol in der Galerie. Über **Abmelden** kannst du die Rolle wechseln.

| Lokales Testkonto | Ausprobieren |
| --- | --- |
| Creator | Die drei mitgelieferten Websites bearbeiten, entfernen und wiederherstellen |
| Designer | Mit einem anfangs leeren Konto eine eigene Website veröffentlichen |
| Owner | Alle Websites ausblenden, freigeben oder in den Papierkorb legen. Konten sperren und entsperren |

Einträge verschwinden beim Entfernen sofort aus der Galerie. Sieben Tage lang ist die Wiederherstellung möglich. Ein von einem Owner entfernter fremder Eintrag bleibt danach bis zur Freigabe verborgen. [Verwaltung in Bildern](docs/design/studio/README.md#12-bis-16--konto-und-verwaltung)

[Zum Feedbackbogen](http://localhost:3210/studio/index.html) – Hier kannst du die Bilder mit **Behalten**, **Ändern** oder **Weglassen** bewerten. Die Auswahl bleibt im Browser. Über «Feedback kopieren» bekommst du alle Bewertungen als Text.

Bei belegten Ports startet `npm run demo -- --port=3240` die sieben Dienste auf 3240 bis 3246. Für den Entwicklungsmodus mit Testkonten nutze `npm run dev -- --demo-auth`. Der Rollenwechsel ist für lokale Tests vorgesehen. Die Demo verwendet eine eigene H2-Datenbank und speichert die Exporte und Bilder in `.data-demo/`. Für dieselbe lokale Datenbank kann nur eine Instanz laufen.

`npm start` verwendet `.data/` und den GitHub-Login. Ohne konfigurierte OAuth-App bleibt die Galerie auf dieser Instanz zum Lesen geöffnet. Die Adresse für eine lokale OAuth-App ist `http://127.0.0.1:3210/api/auth/github/callback`. Übergib `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` und `GALLERY_OWNER_IDS` als Umgebungsvariablen. Bestehende JSON-Einträge werden einmalig importiert. Nur Owner dürfen Einträge ohne zugeordnetes Konto verwalten. `GALLERY_DATA_DIR` kann auf einen anderen lokalen Ordner zeigen. `MAVEN_BIN` kann eine vorhandene Maven-Binary auswählen.

## Online-Betrieb

Die [Vercel-Anleitung](docs/vercel.md) beschreibt den Betrieb mit vier Services, GitHub-Login, PostgreSQL, privatem Bildspeicher und täglicher Bereinigung. Der öffentliche Upload nimmt URLs entgegen. `npm run check:cloud` prüft die Backend-Images mit isolierten Testdaten und Docker Compose.

## Website hinzufügen

1. Öffne [Website hinzufügen](http://127.0.0.1:3210/hochladen), melde dich an und gib eine öffentliche Adresse ein. Eine Domain ohne Protokoll wird mit HTTPS ergänzt. Alternativ wähle lokal **Ordner** für einen statischen Export mit einer `index.html` auf der obersten Ebene.
2. **Vorschau laden** zeigt das Bild vorab. Dieser Schritt ist optional und speichert die Quelle bereits lokal. Bei URLs kann der geladene Seitentitel übernommen werden. Ohne Vorschau verwendet die Galerie die Domain. Beim Ordner gibst du selbst einen Titel an.
3. Ergänze bei Bedarf Tags, Beschreibung, Socials, ein Repository und einen Prompt. Klicke auf **Portfolio veröffentlichen**.
4. In der Galerie werden Websites beim Hover und beim Tastaturfokus farbig. Öffne ein Portfolio, um es zu testen. Wenn die Website keine Einbettung zulässt, bleibt bei erfolgreichem Rendering ein anklickbares Bild. Der Direktlink funktioniert auch ohne Vorschau.
5. **Website öffnen** führt zum Original. **Galerielink kopieren** kopiert die Detailseite mit Projektinfos. Eine lokale Adresse funktioniert nur auf dem Rechner mit der laufenden Galerie.

Die URL inklusive ihrer Parameter wird sichtbar. Nutze nur Links ohne Zugangsdaten oder private Freigabecodes. Die [Dokumentation zum URL-Verfahren](docs/website-per-url.md) erklärt den Ablauf, die Schutzmassnahmen und die Grenzen der lokalen Demo.

Für den Ordner-Upload komprimiert der Browser den gewählten Export automatisch. Verwende relative Pfade. Das Limit liegt bei 1024 Dateien, 48 MiB insgesamt und 12 MiB nach der Komprimierung. Die hochgeladene Website wird über eine eigene Origin ausgeliefert.

## Architektur

```mermaid
flowchart LR
    Browser --> Gateway
    Gateway --> Frontend
    Gateway --> Portfolio
    Gateway --> Preview
    Gateway --> Monitoring
    Portfolio -->|Website registrieren| Website
    Portfolio -->|Konten und Einträge| Datenbank[(H2)]
    Preview -->|Sichtbarkeit und Quelle prüfen| Portfolio
    Preview -->|Website rendern| Website
    Preview -->|Öffentliche Ressourcen abrufen| Extern[Externe Website]
    Browser -->|Live-Vorschau auf eigener Origin| Website
    Browser -->|Falls Einbettung erlaubt| Extern
    Gateway -.->|Service Discovery| Eureka
    Monitoring -.->|Health-Checks| Gateway
```

| Komponente | Port | Aufgabe |
| --- | --- | --- |
| Gateway | `3210` | Spring Cloud Gateway leitet HTTP-Anfragen anhand von Eureka-Einträgen weiter. |
| Frontend | `3211` | Next.js zeigt die Galerie, das Upload-Formular und die interaktive Vorschau. |
| Portfolio | `3212` | Spring Boot verwaltet Konten, Rechte, Entwürfe, Einträge und Papierkorb. |
| Website | `3213` | Spring Boot registriert öffentliche URLs, prüft statische Exporte und liefert Website-Dateien aus. |
| Preview | `3214` | Playwright rendert verlinkte und hochgeladene Websites und meldet Einbettungsbeschränkungen. |
| Monitoring | `3215` | Das Dashboard prüft die Health-Endpunkte der sieben Komponenten. |
| Eureka | `3216` | Verwaltet die registrierten Dienste für das Gateway. |

Die Galerie läuft lokal auf dem Gateway. Die statische Website wird separat über `127.0.0.1:3213` eingebettet. Die [Dienstübersicht](http://localhost:3215/monitor) zeigt aktuelle Health-Checks und bleibt unabhängig von der Galerie erreichbar. Das [Eureka-Dashboard](http://localhost:3216/) zeigt die registrierten Dienste.

| Schnittstelle am Gateway | Zweck |
| --- | --- |
| `GET /api/auth/session` | Meldet das aktuelle Konto, die Art der Anmeldung und die Verfügbarkeit von Ordnern. |
| `GET /api/manage` | Eigene Einträge, für Owner zusätzlich fremde Einträge und Konten. |
| `PUT /api/portfolios/{slug}` | Ändert die Projektangaben. |
| `DELETE /api/portfolios/{slug}` | Verschiebt einen Eintrag für sieben Tage in den Papierkorb. |
| `PATCH /api/portfolios/{slug}` | Stellt wieder her oder ändert als Owner die Sichtbarkeit. |
| `PATCH /api/manage/users/{id}` | Sperrt oder entsperrt ein Konto als Owner. |
| `POST /api/sites` | Nimmt `{"url":"https://example.org/"}` als JSON oder einen statischen Export als `application/zip` an und liefert `siteId`, `siteUrl` und `linked`. |
| `GET /api/sites/{siteId}` | Liefert die registrierte Adresse und die Art der Quelle. |
| `POST /api/portfolios` | Verknüpft `siteId` mit Titel, Beschreibung, Tags, Links und Prompt. |
| `GET /api/portfolios` | Listet veröffentlichte Portfolios, optional mit `?tag=…`. |
| `GET /api/portfolios/{slug}` | Liefert die Details eines veröffentlichten Portfolios. |
| `GET /api/previews/{siteId}.png` | Liefert oder rendert den Screenshot. |
| `GET /api/previews/{siteId}.json` | Liefert Seitentitel, Einbettungsstatus und Art der Quelle. |
| `GET /monitor/status` | Liefert die Health-Ergebnisse als JSON. |

## Prüfen und vorführen

```sh
mvn test
node --test services/preview/*.test.mjs
npm run typecheck
npm run lint
npm run build
```

Die [CI-Pipeline](.github/workflows/ci.yml) prüft bei Pull Requests und Pushes auf `main` die Java-Tests, TypeScript und den Code-Stil. Die Tests des Portfolio-Service prüfen unter anderem Titel und Links, die Reihenfolge der Einträge, Tag-Filter, Detailabruf und Zugriffsrechte. Bei Änderungen an den Diensten oder dem Frontend prüft [der zweite Workflow](.github/workflows/local-checks.yml) zusätzlich PostgreSQL, die Docker-Images und das Verhalten im Browser.

Mit `npm run check` oder `npm run check:local` startet ein Browser-Test alle sieben Dienste mit Testkonten und einem temporären Datenordner. Die Ports 3210 bis 3216 müssen frei sein. Mit `npm run check -- --port=3250` kannst du eine andere Portgruppe wählen.

Der Test lädt [Orbit Studio](examples/orbit) als Ordner hoch, öffnet die Unterseite im Iframe und ruft das Stylesheet direkt ab. Er prüft den Farbwechsel beim Hover, Suche und Tag-Filter, Projektlinks, das Kopieren des Prompts und den Feedbackbogen. Bei einem simulierten Ausfall des Preview-Service prüft er die Meldung im Monitoring, den anklickbaren Platzhalter und die Rückkehr des Vorschaubildes. Beim URL-Test laufen Registrierung und Veröffentlichung über die echten Dienste. Die externe Seite und ihre Renderantworten werden simuliert.

Mit `npm run start -- --review` erzeugst du die [Dokumentationsbilder](docs/design/studio/README.md) aus den drei Beispiel-Websites in einer eigenen Testgalerie. Der optionale Zusatz `--check-url=https://example.org/` prüft anschliessend eine echte öffentliche Adresse im Browser.

Für den Ende-zu-Ende-Test eignet sich der Ordner `examples/orbit`. Prüft die frisch gerenderte Karte, die Navigation zur Unterseite im Iframe, die hinterlegten Social- und Repo-Links, **Prompt kopieren** und den Direktlink. Beim Direktlink sind die Fälle mit Original-URL und mit gehosteter URL vorgesehen.

Für einen manuellen Ausfalltest brauchen beide Prozesse denselben zufälligen Dienstschlüssel. Setze in zwei Terminals denselben Wert für `GALLERY_SERVICE_KEY`, den du einmal mit `openssl rand -hex 32` erzeugst. Starte `npm run demo -- --without-preview` und im zweiten Terminal `GALLERY_DATA_DIR="$PWD/.data-demo" npm run dev:preview`. Stoppe den zweiten Prozess und lade die Galerie neu. Ein neuer Eintrag zeigt einen Platzhalter, der Direktlink bleibt verfügbar. Das Monitoring meldet den Ausfall.

Der Wechsel von einer Galerie-Karte in eine grosse Live-Vorschau orientiert sich am [Vorschauablauf von 21st.dev](https://21st.dev/changelog).
