# Portfolio-Galerie · Projektdefinition

**Modul 321 – Eigene App mit Microservices**

## Erste Repo-Abgabe

Das [Tafelbild vom 15. Dezember](IMG_7595.JPG) nennt die Ziele für die erste funktionsfähige Version. Die folgenden Links führen direkt zu den Nachweisen im Repository.

| Ziel | Wo lässt sich das prüfen? |
| --- | --- |
| Erste Version ausprobieren | [Lokale Demo starten](../README.md#lokal-starten), als **Creator** anmelden und den Ordner [examples/orbit](../examples/orbit) unter einem eigenen Titel hochladen. In der Live-Vorschau öffnet **Selected work** die Unterseite. |
| Erste Services | Der [Website-Service](../services/website) registriert die Website. Der [Portfolio-Service](../services/portfolio) speichert den Eintrag. Der [Preview-Service](../services/preview) erstellt das Vorschaubild. |
| Erste Pipeline-Skripte | [CI](../.github/workflows/ci.yml) prüft Java, TypeScript und den Code-Stil. [Integrationstests](../.github/workflows/local-checks.yml) prüfen unter anderem den Upload und den Ausfall des Preview-Service. |

**Docker** steht auf der Tafel als Frage. Das [Dockerfile](../Dockerfile) definiert bereits je ein Image für die drei fachlichen Dienste. Der [Compose-Test](../compose.cloud-check.yml) startet sie zusammen mit PostgreSQL in einem isolierten Netzwerk. Er lässt sich mit `npm run check:cloud` ausführen.

## Was setzt die Gruppe um?

Wir entwickeln eine Galerie für Portfolio-Websites. Nach der Anmeldung können Ersteller eine öffentliche URL einreichen oder in der lokalen Version den Ordner ihrer fertigen Website auswählen. Sie ergänzen Titel, Beschreibung, Tags, GitHub-Repository, Social-Profile und einen Design-Prompt zum Kopieren.

Die Galerie zeigt automatisch gerenderte Vorschaubilder. Ein Klick öffnet die Website in einer interaktiven Ansicht, soweit der Anbieter die Einbettung erlaubt. Besucher können scrollen und Unterseiten öffnen. **Website öffnen** führt zur Original-URL oder zur gehosteten Website des Uploads. In der Verwaltung können Mitglieder ihre eigenen Einträge bearbeiten. Owner können alle Einträge moderieren und Konten sperren.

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
| Portfolio-Service | Verwaltet Anmeldung, Einträge, Berechtigungen und Papierkorb. | Verknüpft die `siteId` mit dem Konto und den Projektangaben. |
| Website-Service | Prüft eingereichte Adressen und liefert lokale Website-Exporte aus. | Gibt beim Registrieren eine `siteId` und die URL der Website zurück. |
| Preview-Service | Rendert die Website in Chromium und speichert das Vorschaubild. | Prüft die Freigabe für die `siteId` und liefert einen PNG-Screenshot an die Galerie. |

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
        Portfolio -->|Registrierung| Website[Website-Service]
        Gateway --> Preview[Preview-Service]
        Gateway -.->|Dienstadressen| Eureka[Eureka]
        Preview -->|Sichtbarkeit prüfen| Portfolio
        Portfolio --> Datenbank[(H2)]
        Preview -->|Startseite rendern| Website
    end
    Browser -->|Website in Live-Vorschau| Website
    Preview -->|Öffentliche URL rendern| External[Externe Website]
    Browser -->|Wenn Einbettung erlaubt| External
    Monitor[Monitoring] -.->|Health-Checks| Platform
```

Die Skizze zeigt die sieben Dienste für die lokale Vorführung. In der [Cloud-Variante](../docs/vercel.md) übernehmen Vercel und PostgreSQL Teile der Infrastruktur. Die Startseite zeigt gerahmte Vorschaubilder an einer Galeriewand. In der Detailansicht nutzt die Website die verfügbare Breite und ist in ihren Originalfarben bedienbar. Projektlinks und Design-Prompt stehen unter der Website. [Ansichten und Feedbackbogen](../docs/design/studio/README.md)
