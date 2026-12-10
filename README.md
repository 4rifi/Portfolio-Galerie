# Portfolio-Galerie

Eine Galerie für Portfolio-Websites. Wähle den Ordner deines statischen Website-Exports, ergänze deine Links und veröffentliche ihn. Gerenderte Vorschauen erscheinen an der Galeriewand und im Raster. Ein Klick öffnet die hochgeladene Website als interaktive Vorschau mit Socials, Repo und optionalem Design-Prompt.

Die Projektdefinition für Modul 321 enthält den Fun-Faktor, die Gruppenmitglieder, die sieben Dienste und die Skizze. [Abgabe im Ordner `assignment`](assignment/README.md)

## Mini-Demo

Teste die Suche, die Farbwechsel der Vorschaubilder und die interaktiven Beispiel-Websites. In **Orbit Studio** kannst du eine Unterseite öffnen und den Design-Prompt kopieren. **Signal Works** hat einen Button, der die Farben umkehrt. [Mini-Demo öffnen](https://4rifi.github.io/Portfolio-Galerie/)

Eigene Website-Ordner können in der [lokalen Vollversion](#lokal-starten) veröffentlicht werden.

## Designentwürfe

Beim Öffnen der Startseite erscheinen der Willkommensgruss, der Titel und eine schmale Linie. Die kleinen Ladetexte sind sichtbar, solange die Galerie Daten abruft. Danach hängen bis zu drei Vorschaubilder an der Galeriewand. Beim Hover oder Tastaturfokus wechselt das Bild von Grau zu seinen Originalfarben. [Entwürfe zur Seitenstruktur](docs/design/seitenstruktur/README.md)

| Seite | Inhalt |
| --- | --- |
| `/` | Startseite mit Galeriewand und den zwei Einstiegen |
| `/galerie` | Raster mit Suche und Tag-Filtern |
| `/galerie/[slug]` | Teilbare Portfolio-URL mit interaktiver Website, Direktlink und Projektlinks |
| `/hochladen` | Ordner auswählen und Portfolio veröffentlichen |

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

`npm start` baut das Frontend vor dem Start der Dienste. Für Änderungen am Frontend ist `npm run dev` der Entwicklungsmodus.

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

Mit `npm run check:local` startet ein Browser-Test den Stack in einem temporären Datenordner. Der Test prüft den Ladezustand, einen echten Ordner-Upload, die Portfolio-URL nach dem Neuladen und das gerenderte Vorschaubild. Er stoppt den Preview-Service und prüft den Platzhalter, die weiterhin bedienbare Website sowie den Ausfall und die Erholung im Monitoring. Der Test braucht freie Ports von 3210 bis 3216.

Für den Ende-zu-Ende-Test eignet sich der Ordner `examples/orbit`. Prüft die frisch gerenderte Karte, die Navigation zur Unterseite im Iframe, die hinterlegten Social- und Repo-Links, **Prompt kopieren** und den Direktlink. Beim Direktlink sind die Fälle mit Original-URL und mit gehosteter URL vorgesehen.

Für einen reproduzierbaren Ausfalltest startet ihr `npm start -- --without-preview` und in einem zweiten Terminal `npm run dev:preview`. Sobald die Vorschau funktioniert, beendet ihr den zweiten Prozess und ladet die Galerie neu. Ein neuer Eintrag soll einen Platzhalter erhalten und weiter anklickbar sein. Das Monitoring soll den Preview-Service als ausgefallen anzeigen. Bereits im Browser gespeicherte Vorschaubilder können weiter sichtbar bleiben.

Der Wechsel von einer Galerie-Karte in eine grosse Live-Vorschau orientiert sich am [Vorschauablauf von 21st.dev](https://21st.dev/changelog).
