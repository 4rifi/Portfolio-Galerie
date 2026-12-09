# Portfolio-Galerie · Projektdefinition

**Modul 321 – Eigene App mit Microservices**

## Was setzt die Gruppe um?

Wir entwickeln eine Galerie für Portfolio-Websites. Ersteller wählen den Ordner ihrer fertigen Website aus und veröffentlichen ihn mit Titel, Beschreibung und Tags. Sie können die Original-Website, ihr GitHub-Repository und ihre Social-Profile verlinken sowie einen Design-Prompt zum Kopieren hinterlegen.

Die Galerie zeigt automatisch gerenderte Vorschaubilder. Ein Klick öffnet die hochgeladene Website in einer interaktiven Ansicht, in der Besucher scrollen und Unterseiten öffnen können. **Website öffnen** führt zur Original-URL oder zur gehosteten Website des Uploads.

## Technische Microservices

| Komponente | Technologie | Aufgabe |
| --- | --- | --- |
| Frontend | Next.js | Zeigt Galerie, Suche, Upload-Formular und Live-Vorschau. |
| API-Gateway | Spring Cloud Gateway | Empfängt Anfragen und leitet sie anhand der registrierten Dienstadressen weiter. |
| Service Discovery | Eureka | Verwaltet die Registrierung der Dienste. |
| Monitoring | Node.js | Fragt die Health-Endpunkte der sieben Komponenten ab und zeigt Ausfälle an. |

## Funktionale Microservices

| Dienst | Aufgabe | Datenaustausch |
| --- | --- | --- |
| Portfolio-Service | Speichert und lädt veröffentlichte Einträge. | Verknüpft die `siteId` des Uploads mit Titel, Tags, Links und optionalem Prompt. |
| Website-Service | Prüft, speichert und liefert die hochgeladenen Website-Dateien aus. | Gibt beim Upload eine `siteId` und die URL der Website zurück. |
| Preview-Service | Rendert die Startseite eines Uploads in Chromium und speichert das Vorschaubild. | Lädt die Website anhand der `siteId` und liefert einen PNG-Screenshot an die Galerie. |

Portfolio- und Website-Service laufen mit Spring Boot. Der Preview-Service verwendet Node.js und Playwright. Fällt das Rendering aus, kann die Galerie einen Platzhalter anzeigen. Die interaktive Website wird weiterhin vom Website-Service geliefert.

## Fun-Faktor

Beim Darüberfahren wechseln die Vorschaubilder von Grau zu den Originalfarben des Portfolios. Besucher können direkt ausprobieren, wie sich die Website bedient, etwa eine Projekt-Unterseite bei **Orbit Studio** öffnen oder die Farben bei **Signal Works** umkehren. Mit einem hinterlegten Design-Prompt nehmen sie ihre Inspiration für das eigene Projekt mit.

[Skizze zum Hover-Zustand](../docs/design/d-hover-farbvorschau.png)

## Gruppenmitglieder

- Dion Arifi
- Leonis Memeti

## Skizze zum Vorhaben

```mermaid
flowchart LR
    Browser[Browser] --> Gateway[API-Gateway]
    subgraph Platform[Portfolio-Galerie]
        Gateway --> Frontend[Frontend]
        Gateway --> Portfolio[Portfolio-Service]
        Gateway --> Website[Website-Service]
        Gateway --> Preview[Preview-Service]
        Gateway -.->|Dienstadressen| Eureka[Eureka]
        Portfolio -->|Upload prüfen| Gateway
        Preview -->|Startseite rendern| Website
    end
    Browser -->|Website in Live-Vorschau| Website
    Monitor[Monitoring] -.->|Health-Checks| Platform
```

Die Startseite zeigt gerahmte Vorschaubilder an einer Galeriewand. Die Galerie bietet das eckige Raster und einen eigenen Link für jedes Portfolio. In der Detailansicht nutzt die Website die verfügbare Breite und ist in ihren Originalfarben bedienbar. Projektlinks und Design-Prompt stehen unter der Website. [Entwürfe zur Seitenstruktur](../docs/design/seitenstruktur/README.md)
