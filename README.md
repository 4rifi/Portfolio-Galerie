# Portfolio-Galerie

Entdecke Portfolio-Websites und probiere sie direkt aus. Für ein neues Portfolio reicht eine **öffentliche URL**. Alternativ kannst du den Ordner eines statischen Website-Exports auswählen. Beide Varianten erhalten eine Galerie-Detailseite mit Direktlink und optionalen Socials, Repository und Design-Prompt.

**[Elf Ansichten und Feedbackbogen](docs/design/studio/README.md)** · [Website per URL](docs/website-per-url.md) · [Lokal starten](#lokal-starten)

[![Eine gerahmte Website zeigt beim Hover ihre Originalfarben.](frontend/public/studio/images/02-farbe.jpg)](docs/design/studio/README.md)

Die Projektdefinition für Modul 321 enthält den Fun-Faktor, die Gruppenmitglieder, die sieben Dienste und die Skizze. [Abgabe im Ordner `assignment`](assignment/README.md)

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
| `/studio/index.html` | Elf Ideen einzeln bewerten und Feedback kopieren |

- [A · Kartenraster](docs/design/a-kartenraster.png)
- [B · Editorial](docs/design/b-editorial.png)
- [C · Galerie mit Live-Vorschau](docs/design/c-live-vorschau.png)
- [D · Hover mit Originalfarben](docs/design/d-hover-farbvorschau.png)

## Lokal starten

Voraussetzungen sind Java 21, Maven und Node.js ab 22.

```sh
npm ci
npx playwright install chromium
npm start
```

Die Startseite ist unter [localhost:3210](http://localhost:3210/) erreichbar. `npm run seed` lädt in einem zweiten Terminal drei mitgelieferte Beispiel-Websites über das Gateway hoch. Das Beispiel **Orbit Studio** enthält eine Projekt-Unterseite und einen kopierbaren Design-Prompt. **Signal Works** hat einen Button, der die Farbreihenfolge wechselt.

[Zum Feedbackbogen](http://localhost:3210/studio/index.html) – Hier kannst du die Bilder mit **Behalten**, **Ändern** oder **Weglassen** bewerten. Die Auswahl bleibt im Browser. Über «Feedback kopieren» bekommst du alle Bewertungen als Text.

`npm start` baut das Frontend vor dem Start der Dienste. Für Änderungen am Frontend ist `npm run dev` der Entwicklungsmodus. Falls die Standardports belegt sind, startet `npm run start -- --port=3230` die Dienste auf 3230 bis 3236. Für die Beispieldaten mit geändertem Port verwende `GALLERY_PORT=3230 npm run seed`.

Die Website-Dateien, Portfolio-Einträge und Vorschaubilder werden in `.data/` gespeichert. `GALLERY_DATA_DIR` kann auf ein anderes lokales Verzeichnis zeigen. `MAVEN_BIN` kann auf eine vorhandene Maven-Binary zeigen, falls `mvn` nicht auf dem Pfad liegt.

## Website hinzufügen

1. Öffne [Website hinzufügen](http://localhost:3210/hochladen) und gib eine öffentliche Adresse ein. Eine Domain ohne Protokoll wird mit HTTPS ergänzt. Alternativ wähle **Ordner** für einen statischen Export mit einer `index.html` auf der obersten Ebene.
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
    Gateway --> Website
    Gateway --> Preview
    Gateway --> Monitoring
    Portfolio -->|Website-Metadaten| Gateway
    Preview -->|Quelle prüfen| Gateway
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
| Portfolio | `3212` | Spring Boot verwaltet die veröffentlichten Metadaten. |
| Website | `3213` | Spring Boot registriert öffentliche URLs, prüft statische Exporte und liefert Website-Dateien aus. |
| Preview | `3214` | Playwright rendert verlinkte und hochgeladene Websites und meldet Einbettungsbeschränkungen. |
| Monitoring | `3215` | Das Dashboard prüft die Health-Endpunkte der sieben Komponenten. |
| Eureka | `3216` | Verwaltet die registrierten Dienste für das Gateway. |

Die Galerie läuft lokal auf dem Gateway. Die statische Website wird separat über `127.0.0.1:3213` eingebettet. Die [Dienstübersicht](http://localhost:3215/monitor) zeigt aktuelle Health-Checks und bleibt unabhängig von der Galerie erreichbar. Das [Eureka-Dashboard](http://localhost:3216/) zeigt die registrierten Dienste.

| Schnittstelle am Gateway | Zweck |
| --- | --- |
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

Mit `npm run check:local` startet ein Browser-Test den Stack in einem temporären Datenordner. Der Test prüft den Ladezustand, URL-Einträge, einen echten Ordner-Upload, die Portfolio-URL nach dem Neuladen, das gerenderte Vorschaubild und den Feedbackbogen. Die externen Seiten und ihre Renderantworten werden in diesem Test simuliert. Er stoppt den Preview-Service und prüft den Platzhalter, die weiterhin bedienbare Website sowie den Ausfall und die Erholung im Monitoring. Der Test braucht freie Ports von 3210 bis 3216.

Mit `npm run start -- --review` erzeugst du die [Dokumentationsbilder](docs/design/studio/README.md) aus den drei Beispiel-Websites in einer eigenen Testgalerie. Der optionale Zusatz `--check-url=https://example.org/` prüft anschliessend eine echte öffentliche Adresse im Browser.

Für den Ende-zu-Ende-Test eignet sich der Ordner `examples/orbit`. Prüft die frisch gerenderte Karte, die Navigation zur Unterseite im Iframe, die hinterlegten Social- und Repo-Links, **Prompt kopieren** und den Direktlink. Beim Direktlink sind die Fälle mit Original-URL und mit gehosteter URL vorgesehen.

Für einen reproduzierbaren Ausfalltest startet ihr `npm start -- --without-preview` und in einem zweiten Terminal `npm run dev:preview`. Sobald die Vorschau funktioniert, beendet ihr den zweiten Prozess und ladet die Galerie neu. Ein neuer Eintrag soll einen Platzhalter erhalten und weiter anklickbar sein. Das Monitoring soll den Preview-Service als ausgefallen anzeigen. Bereits im Browser gespeicherte Vorschaubilder können weiter sichtbar bleiben.

Der Wechsel von einer Galerie-Karte in eine grosse Live-Vorschau orientiert sich am [Vorschauablauf von 21st.dev](https://21st.dev/changelog).
