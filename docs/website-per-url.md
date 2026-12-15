# Websites per URL

Eine bereits veröffentlichte Website bleibt auf ihrem bisherigen Hosting. Die Galerie speichert die angegebene Adresse, die Projektinfos und eine gerenderte Vorschau. Für einen statischen Export gibt es weiterhin den Ordner-Upload. Beide Wege führen zur gleichen Detailansicht.

## Im Browser

Öffne [Website hinzufügen](http://127.0.0.1:3210/hochladen), melde dich an, gib eine öffentliche Adresse ein und klicke auf **Vorschau laden**. Die Galerie ergänzt bei Bedarf `https://`. Wenn das Bild stimmt, kannst du direkt veröffentlichen. Die weiteren Angaben sind bei einem Link optional.

| Situation | Verhalten |
| --- | --- |
| Kein Titel eingetragen | Nach einer Vorschau wird der geladene Seitentitel verwendet. Sonst dient die Domain als Titel. |
| Die Website lässt sich einbetten | In der Detailansicht öffnet sich die Live-Website in einem eingeschränkten Iframe. Du kannst zum Bild wechseln. |
| Die Website beschränkt die Einbettung | Bei erfolgreichem Rendern erscheint ein anklickbares Farbbild mit Direktlink. |
| Die Vorschau ist ausgefallen | Der Eintrag lässt sich trotzdem veröffentlichen. «Website öffnen» bleibt verfügbar. |
| Du kopierst den Galerielink | Der Link enthält die Detailseite einschliesslich Projektinfos. Eine lokale Adresse funktioniert nur auf dem Gerät mit der laufenden Galerie. |

## Ablauf in den Diensten

```mermaid
sequenceDiagram
    actor Person
    participant UI as Galerie
    participant Sites as Website-Service
    participant Preview as Preview-Service
    participant Web as Externe Website
    participant Store as Portfolio-Service
    Person->>UI: Adresse eingeben
    UI->>Store: POST /api/sites mit Sitzung und JSON
    Store->>Sites: Öffentliche Adresse prüfen und registrieren
    Sites-->>Store: siteId, siteUrl, linked
    Store->>Store: Entwurf an Konto binden
    Store-->>UI: siteId, siteUrl, linked
    opt Vorschau laden
        UI->>Preview: GET /api/previews/{siteId}.json
        Preview->>Store: Zugriff und registrierte Adresse prüfen
        Preview->>Web: Geprüfte öffentliche Ressourcen abrufen
        Preview-->>UI: Titel und Einbettungsstatus
        UI->>Preview: GET /api/previews/{siteId}.png
        Preview-->>UI: Bild aus dem Cache
    end
    Person->>UI: Portfolio veröffentlichen
    UI->>Store: POST /api/portfolios mit siteId und Metadaten
    Store->>Store: Konto und Gültigkeit des Entwurfs prüfen
    Store-->>UI: Eintrag mit eigenem Slug
```

Der Browser spricht lokal mit dem Gateway. Das Frontend verwendet beim Veröffentlichen die bereits vorbereitete `siteId`. Wird die Quelle geändert, registriert es sie neu. Ohne vorherige Vorschau entsteht das Bild beim ersten Abruf. Für verlinkte Seiten versucht der Dienst nach 24 Stunden beim nächsten Abruf ein neues Rendering. Mehrere gleichzeitige Anfragen für dieselbe ID teilen sich pro Instanz den Renderauftrag.

### API-Beispiel

```http
POST /api/sites HTTP/1.1
Origin: http://127.0.0.1:3210
Cookie: gallery_3210_session=<session>
X-Gallery-Action: 1
Content-Type: application/json

{"url":"https://example.org/portfolio/"}
```

Im Browser setzt die Sitzung das Cookie automatisch. Die Antwort enthält `siteId`, `siteUrl` und `linked: true`. Für den lokalen Ordner-Upload akzeptiert dieselbe Schnittstelle ein Archiv und meldet `linked: false`. Bestehende Datensätze ohne dieses Feld gelten als Ordner.

Der Portfolio-Service liest die registrierte URL anhand der ID nach. Bei verlinkten Websites ist diese URL auch der Direktlink. Eine abweichende Originaladresse im Formular kann den registrierten Link nicht überschreiben.

## Grenzen und Schutzmassnahmen

- Verwende ausschliesslich öffentliche Links ohne Zugangsdaten, private Freigabecodes oder Sitzungsschlüssel. Der vollständige Link inklusive Parametern wird gespeichert und nach der Veröffentlichung in den Portfolio-Daten sichtbar.
- Für die Registrierung sind HTTP und HTTPS mit Standardports und Domainnamen vorgesehen. Benutzername, Passwort, IP-Literale und typische lokale Domain-Endungen werden abgelehnt.
- Beim Rendern prüft der Vorschau-Dienst die aufgelösten Adressen vor dem Verbindungsaufbau. Für jeden Weiterleitungsschritt und jede zugelassene Ressource wird die Adresse erneut geprüft. Der HTTP-Client verbindet sich mit der geprüften IP und behält den ursprünglichen Host für TLS und die Auswahl der Website bei. Siehe [OWASP zu serverseitigen URL-Abrufen](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html).
- Der Renderer begrenzt pro Seitenaufruf die Anzahl auf 80 Abrufe, Weiterleitungen auf vier Schritte, einzelne Antworten auf 5 MiB und die Gesamtgrösse auf 20 MiB. Nur ausgewählte GET-Anfragen erhalten Daten. Die Chromium-Sitzung erhält keine Logins aus deinem Browser. Seiten mit Anmeldung, Bot-Schutz, grossen Medien oder besonderen Browseranforderungen können deshalb unvollständig erscheinen.
- Der Dienst wertet [CSP frame-ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors) und [X-Frame-Options](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Frame-Options) konservativ aus. Eine konkrete Liste erlaubter Ursprünge führt zur Bildansicht. Das Live-Fenster lädt die Originaladresse über den Browser. Dort gelten die Regeln der Website und die Iframe-Sandbox. Bei Einschränkungen hilft der Direktlink.
- Die lokale Demo speichert Dateien in `.data-demo/` ohne anwendungseigene Verschlüsselung. Bereits **Vorschau laden** registriert die Quelle oder überträgt einen gewählten Ordner. Ein nicht veröffentlichter Entwurf bleibt beim Abbrechen zunächst erhalten und läuft nach 24 Stunden ab.
- Die Vorschau prüft bei jedem Abruf den Zugriff, auch für gespeicherte Bilder. Gesperrte Konten und ausgeblendete Einträge sind öffentlich unsichtbar. Ein externer Direktlink bleibt beim ursprünglichen Anbieter gültig.
- Im [Cloud-Betrieb](vercel.md) gelten ein konfigurierbares Limit pro Konto und eine tägliche Bereinigung. Das GitHub-Konto belegt die Identität des Einreichenden. Eine Prüfung des Domainbesitzes findet nicht statt.

## Tests

`npm run check:local` testet Registrierung, Veröffentlichung, die Wiederverwendung der vorbereiteten ID und das Neuladen im Browser. Die externe Website und ihre Renderantworten sind für diesen Test simuliert. Die Java- und Node-Tests prüfen unter anderem alte Daten, Adressregeln, Weiterleitungen und Grössenlimits.

Mit `npm run start -- --review --check-url=https://example.org/` kannst du nach den Dokumentationsbildern zusätzlich eine echte öffentliche Website prüfen. Die URL wird ausschliesslich in der temporären Testgalerie eingetragen. Dieser Lauf kontaktiert die angegebene Website und setzt voraus, dass sie sich rendern lässt. Die Dokumentationsbilder enthalten weiterhin nur die mitgelieferten Beispiele.

Beim lokalen Test des Branches am 14. Dezember 2026 liess sich [4rifi](https://4rifi.vercel.app/) in der Live-Ansicht öffnen und zum Bild umschalten. Beim [Projekt-Repo](https://github.com/4rifi/Portfolio-Galerie) erschien nach dem Neuladen die Bildansicht mit Direktlink. Externe Websites können ihre Regeln jederzeit ändern.
