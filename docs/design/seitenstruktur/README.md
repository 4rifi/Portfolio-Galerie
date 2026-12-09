# Entwürfe zur Seitenstruktur

Vier Seiten mit eckigen Formen, feinen Linien und einer grauweissen Oberfläche. Die Portfolio-Vorschauen bringen ihre eigenen Farben mit.

## Intro beim Laden

Beim Öffnen von `/` erscheint der weisse Willkommensbildschirm während eines tatsächlichen Ladevorgangs. Unter der Begrüssung stehen «Inspire others. Find inspiration.» und «Getting the gallery ready…». Die schmale graue Leiste bewegt sich, bis die Inhalte für den Einstieg bereit sind. Sind sie schon geladen, öffnet sich die Startseite direkt.

![Weisser Intro-Bildschirm mit Begrüssung, kurzer Statuszeile und grauer Ladeleiste](07-intro.png)

## Startseite mit Galeriewand

Die helle Galeriewand zeigt veröffentlichte Nutzer-Websites in eigenen Rahmen und startet in Grau. **Galerie öffnen** und **Website hochladen** sind direkt erreichbar. Die drei Demo-Websites dienen im Entwurf als Beispielmotive.

![Startseite mit drei gerahmten Website-Vorschauen in Grau](08-galeriewand-grau.png)

### Galeriewand beim Hover

Beim Hover blendet die einzelne Vorschau weich in ihre Originalfarben. Beim Verlassen geht sie zurück zu Grau. Ein Klick öffnet die interaktive Vorschau.

![Auf der Galeriewand erscheint Orbit Studio unter dem Mauszeiger in seinen Originalfarben](09-galeriewand-hover.png)

<details>
<summary>Frühere Startseitenentwürfe</summary>

- [Startseite mit Einzelvorschau](01-startseite.png)
- [Orangefarbene Ladeleiste beim Hover](02-startseite-hover.png)
- [Erster Entwurf der Galeriewand](06-startseite-galeriewand.png)

</details>

## Galerie

`/galerie` gibt den gerenderten Websites ein grosses Raster. Die Karte unter dem Mauszeiger zeigt ihre Originalfarben. Suche und Filter sind über **Suche** erreichbar.

![Galerie mit Orbit Studio in Originalfarben und den übrigen Vorschaubildern in Grau](03-galerie.png)

## Portfolio-Ansicht

`/galerie/[slug]` zeigt die ausgewählte Website über die verfügbare Breite. **Website öffnen** führt zur Website. Repository, Socials und Design-Prompt folgen unter der Vorschau.

![Portfolio-Ansicht mit breiter Live-Vorschau und einer schmalen Leiste für Aktionen](04-portfolio.png)

## Upload

`/hochladen` führt von der Ordnerauswahl über die Portfoliodaten bis zum Veröffentlichen.

![Upload-Seite mit Ordnerauswahl, Formularfeldern und der Aktion Veröffentlichen](05-upload.png)

<details>
<summary>ImageGen-Prompts</summary>

Die Bilder wurden mit integriertem ImageGen erstellt. Für den Hover-Entwurf diente das erste Startseitenbild als Vorlage.

### Startseite

```text
Use case: ui-mockup. High-fidelity product design mockup of a real desktop webpage for an independent project named Portfolio-Galerie. Wide 16:9 full-bleed browser viewport from edge to edge, straight-on as a screenshot. Follow a precise Swiss editorial design system: pure white #ffffff, near-black #232323, cool gray #f3f3f3, light gray 1px hairlines, hard square corners on all gallery UI, no rounded containers, no shadows, no gradients in app chrome. Bold tight modern grotesk typography similar to existing system sans. A restrained 64px high top row and 32px horizontal page gutters. Build a polished layout with careful proportions, consistent baseline and clean whitespace. It must read as a possible screenshot of an actual website. No made-up feature badges, no external device or browser frame, no sample-board title outside the design, no watermark. Use only the specified readable interface copy.

Page: new landing page, the entry point to the portfolio showcase. Wordmark “Portfolio-Galerie” in the slim top bar at top left, a fine line below the bar, no duplicated navigation. In the main hero, comfortable margin and a clearly aligned two-column composition around the vertical center. Left column: small welcome line “Welcome to the”, followed by the striking heavy black title “Portfolio Internet” then “Gallery” on two lines, as a single readable phrase. Under title, a single muted gray sentence “Portfolio-Websites entdecken und ausprobieren.” Under it, two immediately actionable square buttons on the same line: black primary “Galerie öffnen” and white outline “Website hochladen”. Right column: one substantial 16:10 grayscale Orbit Studio preview with a narrow square border and compact caption “Orbit Studio” plus a small diagonal arrow. The Orbit Studio example website has a dark pine-green #182321 background, cream lettering, a giant left-aligned two-line headline “Design in” and “motion.”, with “motion.” in lime #d2f08f italic serif. A large moss-green planet sphere and three fine elliptical orbit paths sit on the right. Small site header says “Orbit Studio” at left and “Selected work” on the right. It is a screenshot inside the gallery interface, so its colors and independent design do not extend into the gallery's white chrome. For this landing screenshot convert that website preview to strictly neutral grayscale, including the orbit artwork. There is generous free space below the hero. Near the bottom center of the visible webpage, show a SMALL thin but clearly visible horizontal loading bar about 290px wide and 4px high. Its first roughly 70% is medium gray, its other 30% pale gray. No progress percentage and no extra copy around the bar. This is the calm DEFAULT non-hover state, entire website green-free and completely monochrome. No giant black blocks, no distracting art outside the preview.
```

### Startseite beim Hover

```text
Use case: precise-object-edit, hover state for a website mockup. Edit Image 1, the existing Portfolio-Galerie landing page, as a precise near-identical state comparison. Keep its aspect ratio, composition, dimensions, exact copy, buttons, borders, all typography and the entire grayscale Orbit Studio example preview as seen. Preserve the length, thickness and exact bottom-center position of the existing horizontal loading bar, including its pale-gray unfilled right quarter. Modify only the gray filled segment of that small loading bar, recoloring it to a warm muted burnt orange (#BE5B32). Put a very small standard black desktop arrow pointer with thin white outline right on top of the orange segment, its tip touching the line near its end. The single warm orange line is the only color on the entire mockup. The webpage is the same exact moment, with only the pointer and line color added for hover. No zoom, no recrop, no duplicate text, no extra annotation, no percentage, no changes anywhere above the line.
```

### Galerie

```text
Use case: ui-mockup. High-fidelity product design mockup of a real desktop webpage for an independent project named Portfolio-Galerie. Wide 16:9 full-bleed browser viewport from edge to edge, straight-on as a screenshot. Follow a precise Swiss editorial design system: pure white #ffffff, near-black #232323, cool gray #f3f3f3, light gray 1px hairlines, hard square corners on all gallery UI, no rounded containers, no shadows, no gradients in app chrome. Bold tight modern grotesk typography similar to existing system sans. A restrained 64px high top row and 32px horizontal page gutters. Build a polished layout with careful proportions, consistent baseline and clean whitespace. It must read as a possible screenshot of an actual website. No made-up feature badges, no external device or browser frame, no sample-board title outside the design, no watermark. Use only the specified readable interface copy.

Page: gallery grid. The slim top row holds wordmark “Portfolio-Galerie” on the left, restrained text button “Suche” and a black square “Website hochladen” button at the right. A faint horizontal rule below. The website previews start right below, without a hero heading, without a visible search field or any sidebar. Show a precise large two-column grid with 20px gutter. First row has two same-size 16:10 website screenshots spanning almost the whole viewport width, each a hairline rectangular border and caption below. Left card caption “Orbit Studio” and a small directional arrow. Show this card in ORIGINAL COLOR with a tiny plain black-and-white mouse cursor over the sphere to communicate hover. The Orbit Studio example website has a dark pine-green #182321 background, cream lettering, a giant left-aligned two-line headline “Design in” and “motion.”, with “motion.” in lime #d2f08f italic serif. A large moss-green planet sphere and three fine elliptical orbit paths sit on the right. Small site header says “Orbit Studio” at left and “Selected work” on the right. It is a screenshot inside the gallery interface, so its colors and independent design do not extend into the gallery's white chrome. Right card caption “Form und Fläche”; strictly grayscale independent minimal design site, pale gray background, the serif headline “Shape and space.” and an abstract geometric square containing a circular form. In the next row, show the upper part of a third grayscale site on the LEFT, clearly labelled within its own screenshot “Signal Works” and featuring broad geometric gray bands. Let the two main thumbnails take visual precedence. No extra badges, hero or navigation card. The only colors anywhere are the green and lime inside the hovered Orbit Studio screenshot.
```

### Portfolio-Ansicht

```text
Use case: ui-mockup. High-fidelity product design mockup of a real desktop webpage for an independent project named Portfolio-Galerie. Wide 16:9 full-bleed browser viewport from edge to edge, straight-on as a screenshot. Follow a precise Swiss editorial design system: pure white #ffffff, near-black #232323, cool gray #f3f3f3, light gray 1px hairlines, hard square corners on all gallery UI, no rounded containers, no shadows, no gradients in app chrome. Bold tight modern grotesk typography similar to existing system sans. A restrained 64px high top row and 32px horizontal page gutters. Build a polished layout with careful proportions, consistent baseline and clean whitespace. It must read as a possible screenshot of an actual website. No made-up feature badges, no external device or browser frame, no sample-board title outside the design, no watermark. Use only the specified readable interface copy.

Page: full-width detail view of Orbit Studio in an interactive embedded live website. The WHOLE gallery app top bar is just three elements horizontally: “← Zur Galerie” at the far left, “Orbit Studio” centered in strong dark text, and a small white outlined square-corner action “Website öffnen ↗” at the far right. Below this bar, within a 32px white page gutter, the selected website is a SINGLE dominating uninterrupted horizontal browser-like content area using nearly all available page width and most of the mockup height. The rectangular viewport only has a delicate 1px neutral border. The Orbit Studio example website has a dark pine-green #182321 background, cream lettering, a giant left-aligned two-line headline “Design in” and “motion.”, with “motion.” in lime #d2f08f italic serif. A large moss-green planet sphere and three fine elliptical orbit paths sit on the right. Small site header says “Orbit Studio” at left and “Selected work” on the right. It is a screenshot inside the gallery interface, so its colors and independent design do not extend into the gallery's white chrome. Reproduce this example in its FULL ORIGINAL COLORS and a premium confident bold composition. Under the large website viewport only, a single quiet left-aligned row of small gray-outline rectangular actions labelled “Repository ↗”, “Socials ↗”, “Prompt kopieren”. Use generous white space below. No sidebar, no list of other projects, no label floating over the site, no fake browser chrome, no miniature phone frames. Color is confined strictly to the live website preview.
```

### Upload

```text
Use case: ui-mockup. High-fidelity product design mockup of a real desktop webpage for an independent project named Portfolio-Galerie. Wide 16:9 full-bleed browser viewport from edge to edge, straight-on as a screenshot. Follow a precise Swiss editorial design system: pure white #ffffff, near-black #232323, cool gray #f3f3f3, light gray 1px hairlines, hard square corners on all gallery UI, no rounded containers, no shadows, no gradients in app chrome. Bold tight modern grotesk typography similar to existing system sans. A restrained 64px high top row and 32px horizontal page gutters. Build a polished layout with careful proportions, consistent baseline and clean whitespace. It must read as a possible screenshot of an actual website. No made-up feature badges, no external device or browser frame, no sample-board title outside the design, no watermark. Use only the specified readable interface copy.

Page: dedicated upload form, same app. Top wordmark “Portfolio-Galerie” at left and compact text link “Zur Galerie ↗” on the right. White page divided by a thin gray rule; put a centered app content column about 760px wide, all fields and labels left-aligned within it. Strong heading at top “Website hochladen”. Below heading is a wide, calmly shaded #f3f3f3 rectangular folder selector with thin square border, a simple small grayscaled outline folder icon, bold “Ordner auswählen”, and a meaningful short line “Ordner mit index.html und Website-Dateien”. Then a tidy compact deliberate form, exactly: full-width empty field “Titel”, full-width textarea “Beschreibung”, a two-column row of inputs labelled “Original-URL” and “Repository”, full-width input “Socials”, full-width multiline field “Design-Prompt”. Draw thin gray borders and sparse clear typographic labels. The bottom edge includes one black solid square “Veröffentlichen” button aligned to the right, a small amount of margin beneath. No decoration, logos, bright colors, placeholder paragraphs or demo preview. Keep vertical spacing disciplined so all elements fit in the 16:9 viewport.
```

### Startseite mit Galeriewand

```text
Use case: ui-mockup and style-preserving edit. Image 1 is the existing landing page and the exact layout to edit. Images 2, 3 and 4 are the contents of three actual example web pages from this same project: Orbit Studio, Form und Fläche and Signal Works, respectively.

Make one polished 16:9 desktop mockup of the same landing page. Preserve the image 1 crop, the top-left wordmark and its dividing line, the exact left-column text and two square buttons, their alignment and size, the white background, and the small neutral gray loading bar below. Edit only the right-hand sample viewport, including its old caption row.

Replace that single sample card with a single large, slim matte-black physical picture frame in the same rectangular footprint. Looking inside this outer frame, you see a real, pale neutral-white contemporary gallery wall, with a little architectural depth from gentle photographic shadows and a subtle inside bevel. On the wall are three distinct individually framed landscape artworks. The artworks are recognizable miniature WEBSITE SCREENSHOTS from the references, with their actual site typography and hero artwork inside each frame. Hang the largest Orbit Studio work on the left at eye height. Hang two slightly smaller works, Form und Fläche above Signal Works, on the right, with well judged spacing. Show enough of the bare white wall and slight cast shadows below the frames to clearly read as actual framed exhibits in a small gallery, not a flat web grid. Front-facing camera, clean eye-level composition, geometric square-edged frames, minimal wall only, no furniture and no people. Each site should be legible enough to recognize as a web page.

Show a tiny real desktop cursor hovering the Orbit Studio artwork, with Orbit in its original dark pine green and lime colors. Present the other two site artworks in proper neutral grayscale. All gallery architecture and every part of the outside web interface remain in strict shades of white, gray and black. The empty neutral loading bar remains visible at the same position and width, and no new external caption, decoration, perspective effect on the main UI, watermark, or labels are added. The final image is a review-ready screenshot of the full landing page, with the framed gallery wall occupying the right pane.
```

```text
Use case: precise-object-edit. Keep the supplied landing-page mockup. Change ONLY the contents of the two smaller pictures hung on the FAR RIGHT of the framed gallery wall. Transform those two entire website pictures into completely desaturated grayscale: replace the beige and orange-red of the top-right “Shape and space.” site with exactly neutral shades of gray, and replace the purple background and every colorful swatch in the bottom-right “Send a signal.” site with exactly neutral shades of gray. Preserve those websites, their composition, language and copies and their physical framing. Keep the large left Orbit Studio picture in its EXISTING full green and lime color, with the existing mouse pointer showing it is the one under hover. The left-hand website UI, the text, the buttons, the photo frame, light gallery wall, shadows, gray progress bar, and the 16:9 layout stay exactly as in the input. Please retain precise legibility. This is strictly a local color edit of the two small right artworks, with no resizing, repositioning, or crop.
```

### Intro beim Laden

```text
Use case: ui-mockup. Build a high-fidelity browser viewport image for the brief real loading state of an independent website, the Portfolio Internet Gallery. A wide 16:9 desktop screenshot, pure white #ffffff flat edge-to-edge canvas, generous deliberate negative space. This is a singular, almost empty title screen. There are NO headers, navigation, logo, framed art, images, website screenshots, buttons, browser bars, gradients, decorative grids or cards anywhere.

Centered in the viewport, place one beautifully typeset compact stack using a precise black Swiss editorial grotesk. The smaller first line reads exactly “Welcome to the”. The commanding strong black headline reads exactly “Portfolio Internet Gallery”, set in a single well-fitted wide line around 74px, slightly tight tracking. Place a small quieter slate gray subtitle exactly “Inspire others. Find inspiration.” beneath with breathing room. After a clearer gap, add the very small but legible neutral-gray status “Getting the gallery ready…” followed by a thin square-ended horizontal progress track about 260 pixels across. The track is light neutral gray and has a shorter dark-gray segment within it, conveying a small moving line during actual loading. No percentage, spinner, timing label or illustration. Typography and track all grayscale. The white well-balanced whitespace and restraint should make this look like the real opening frame of a refined minimal art gallery website, not a slide or poster.
```

### Galeriewand in Graustufen

```text
Use case: precise-object-edit. Image 1 is our finished landing page with the right-side black picture frame looking onto a physical gallery wall. Produce the exact same full 16:9 page as its neutral resting state, immediately after initial content has loaded.

Do ONLY these three changes: (1) change the green/lime Orbit Studio image inside the larger LEFT frame on the gallery wall to genuine, fully neutral grayscale. Keep its typography, illustrations and contents, preserving their light/dark contrasts. The two smaller pictures already in gray should remain gray. (2) remove the small desktop mouse cursor over the Orbit Studio panel. (3) erase the entire small gray progress line close to the bottom center of the overall page; restore the matching pure white background there. This line belongs to a separate loading screen. The page should have no loading controls, progress line, or captions added here. Preserve the exact crop, heading, text including “Portfolio Internet Gallery”, top wordmark, layout, French-free German copy, both square buttons, empty white space, outer picture frame, all inner frames and shadows. Do not redesign the wall or touch the rest of the website. The whole screenshot must appear monochrome white, black and neutral gray.
```

### Galeriewand beim Hover

```text
Use case: precise-object-edit for one matching user interaction state. On the supplied 16:9 portfolio-gallery landing-page image, erase ONLY the narrow gray progress line near the bottom center and restore the pure white background there. The loading indicator now belongs to a different screen. Keep the identical full landing page, exact wording and typography, spacing, gallery wall, shadows, photo frames, and two square buttons. In the gallery wall, keep the Orbit Studio image on the left in original deep green and lime with its existing small desktop cursor visibly hovering over it. The other two websites on the right stay strictly neutral grayscale with their same designs. Do not alter dimensions, artwork, composition, orientation or crop. No color outside the currently hovered Orbit Studio website.
```

</details>
