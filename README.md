# Portfolio-Galerie

Eine Galerie für Portfolio-Websites. Wähle den Ordner deines statischen Website-Exports, ergänze deine Links und veröffentliche ihn. Auf der Startseite erscheint ein gerendertes Vorschaubild. Ein Klick öffnet die hochgeladene Website als interaktive Vorschau mit Socials, Repo und optionalem Design-Prompt.

Die Projektdefinition für Modul 321 enthält den Fun-Faktor, die Gruppenmitglieder, die sieben Dienste und die Skizze. [Abgabe im Ordner `assignment`](assignment/README.md)

## Mini-Demo

Teste die Suche, die Farbwechsel der Vorschaubilder und die interaktiven Beispiel-Websites. In **Orbit Studio** kannst du eine Unterseite öffnen und den Design-Prompt kopieren. **Signal Works** hat einen Button, der die Farben umkehrt. [Mini-Demo öffnen](https://4rifi.github.io/Portfolio-Galerie/)

Eigene Website-Ordner können in der [lokalen Vollversion](#lokal-starten) veröffentlicht werden.

## Designentwürfe

Eine kleine Begrüssungsseite und eigene Ansichten für Galerie, Portfolio und Upload sind als nächste Version skizziert. [Entwürfe zur Seitenstruktur](docs/design/seitenstruktur/README.md)

Auf der Startseite stehen grosse Vorschaubilder direkt unter der Kopfzeile. Suche und Tag-Filter lassen sich dort öffnen. Beim Hover oder Tastaturfokus wechselt die Karte von Grau zu ihren Originalfarben. Die Live-Vorschau nutzt die verfügbare Breite und zeigt die Website in Originalfarben. Projektlinks und Design-Prompt stehen darunter.

- [A · Kartenraster](docs/design/a-kartenraster.png)
- [B · Editorial](docs/design/b-editorial.png)
- [C · Galerie mit Live-Vorschau](docs/design/c-live-vorschau.png)
- [D · Hover mit Originalfarben](docs/design/d-hover-farbvorschau.png)

## Lokal starten

Voraussetzungen sind Java 21, Maven und Node.js ab 22.

```sh
npm ci
npx playwright install chromium
npm run dev
```

Die Galerie ist unter [localhost:3210](http://localhost:3210/) erreichbar. `npm run seed` lädt drei mitgelieferte Beispiel-Websites über das Gateway hoch. Das Beispiel **Orbit Studio** enthält eine Projekt-Unterseite und einen kopierbaren Design-Prompt. **Signal Works** hat einen Button, der die Farbreihenfolge wechselt.

Die Website-Dateien, Portfolio-Einträge und Vorschaubilder werden in `.data/` gespeichert. `GALLERY_DATA_DIR` kann auf ein anderes lokales Verzeichnis zeigen. `MAVEN_BIN` kann auf eine vorhandene Maven-Binary zeigen, falls `mvn` nicht auf dem Pfad liegt.

## Website hochladen

1. Öffne **Website hochladen** und wähle den Exportordner aus. Darin liegt die `index.html` direkt neben den zugehörigen Dateien und Unterordnern. Verwende relative Pfade für Unterseiten und Assets.
2. Setze einen Titel und hinterlege bei Bedarf Socials, ein Repository, einen Design-Prompt und die Original-URL.
3. Veröffentliche den Eintrag. Die Galerie rendert das Vorschaubild beim ersten Aufruf der Karte und speichert es für spätere Aufrufe.
4. Klicke auf die Karte, um die Website im Iframe auszuprobieren. **Website öffnen** führt zur Original-URL oder zur gehosteten Website, wenn keine Original-URL hinterlegt ist.

Der Browser komprimiert die Dateien für die Übertragung und behält dabei die relativen Pfade bei. Der Ordner darf bis zu 1024 Dateien und 48 MiB enthalten. Für die komprimierte Übertragung gilt ein Limit von 12 MiB. Die Vorschau verwendet eine eigene Origin für die hochgeladene Website. Im Iframe werden Skripte der Website ausgeführt und ihre mitgelieferten Dateien geladen.

## Architektur

```mermaid
flowchart LR
    Browser --> Gateway
    Gateway --> Frontend
    Gateway --> Portfolio
    Gateway --> Website
    Gateway --> Preview
    Gateway --> Monitoring
    Portfolio -->|Upload-Metadaten| Gateway
    Preview -->|Upload prüfen| Gateway
    Preview -->|Website rendern| Website
    Browser -->|Live-Vorschau auf eigener Origin| Website
    Gateway -.->|Service Discovery| Eureka
    Monitoring -.->|Health-Checks| Gateway
```

| Komponente | Port | Aufgabe |
| --- | --- | --- |
| Gateway | `3210` | Spring Cloud Gateway leitet HTTP-Anfragen anhand von Eureka-Einträgen weiter. |
| Frontend | `3211` | Next.js zeigt die Galerie, das Upload-Formular und die interaktive Vorschau. |
| Portfolio | `3212` | Spring Boot verwaltet die veröffentlichten Metadaten. |
| Website | `3213` | Spring Boot prüft und speichert statische ZIP-Exporte und liefert die Site-Dateien aus. |
| Preview | `3214` | Playwright rendert Startseiten in Chromium und speichert die Screenshots. |
| Monitoring | `3215` | Das Dashboard prüft die Health-Endpunkte der sieben Komponenten. |
| Eureka | `3216` | Verwaltet die registrierten Dienste für das Gateway. |

Die Galerie läuft lokal auf dem Gateway. Die statische Website wird separat über `127.0.0.1:3213` eingebettet. Die [Dienstübersicht](http://localhost:3215/monitor) zeigt aktuelle Health-Checks und bleibt unabhängig von der Galerie erreichbar. Das [Eureka-Dashboard](http://localhost:3216/) zeigt die registrierten Dienste.

| Schnittstelle am Gateway | Zweck |
| --- | --- |
| `POST /api/sites` | Nimmt ein ZIP als `application/zip` entgegen und gibt `siteId` und `siteUrl` zurück. |
| `GET /api/sites/{siteId}` | Liefert Metadaten des Uploads. |
| `POST /api/portfolios` | Verknüpft `siteId` mit Titel, Beschreibung, Tags, Links und Prompt. |
| `GET /api/portfolios` | Listet veröffentlichte Portfolios, optional mit `?tag=…`. |
| `GET /api/portfolios/{slug}` | Liefert die Details eines veröffentlichten Portfolios. |
| `GET /api/previews/{siteId}.png` | Liefert oder rendert den Screenshot. |
| `GET /monitor/status` | Liefert die Health-Ergebnisse als JSON. |

## Prüfen und vorführen

```sh
mvn test
npm run typecheck
npm run lint
npm run build
```

Der lokale Check hat Typecheck, Lint, den Frontend-Build und 21 Maven-Tests bestanden. Die Maven-Tests, Typecheck und Lint laufen bei jedem Push im CI-Workflow. Die Tests des Portfolio-Service prüfen die Validierung von Titel, Tags und Links, die Slugs und die Reihenfolge der Einträge sowie Tag-Filter und Detailabruf der API. Der Test mit MockMvc lädt ein ZIP über den HTTP-Controller hoch und prüft den Abruf der Startseite, einer Projekt-Unterseite und des Stylesheets. Für den Ordnertransfer wurde geprüft, dass der Website-Service die erzeugten Upload-Daten samt Unterseite und Stylesheet korrekt speichert. Die statische Mini-Demo wird im GitHub-Pages-Workflow im Browser geprüft.

Der Ende-zu-Ende-Test und der Ausfalltest laufen gegen die gestartete Galerie. Startet sie ohne Preview-Service und mit eigenem Datenordner, damit die Testeinträge nicht in `.data/` landen. Danach startet ihr den Test in einem zweiten Terminal.

```sh
GALLERY_DATA_DIR=.data-e2e npm run dev -- --without-preview
npm run check
```

Das Skript startet den Preview-Service selbst und lädt `examples/orbit` zweimal über das Upload-Formular hoch. Es prüft die gerenderte Karte mit Farbwechsel beim Hover, die Unterseite im Iframe, die Social- und Repo-Links, **Prompt kopieren**, Suche und Tag-Filter sowie den Direktlink zur gehosteten Website samt Unterseite und Stylesheet. Danach beendet es den Preview-Service. Der zweite Eintrag muss einen Platzhalter zeigen und weiter anklickbar sein, und das Monitoring muss den Preview-Service als ausgefallen melden. Jeder Durchlauf veröffentlicht zwei Einträge mit dem Tag `E2E`. Der Direktlink mit hinterlegter Original-URL ist noch nicht abgedeckt.

Der Wechsel von einer Galerie-Karte in eine grosse Live-Vorschau orientiert sich am [Vorschauablauf von 21st.dev](https://21st.dev/changelog).
