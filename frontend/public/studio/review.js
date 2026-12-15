const designs = [
  ["01-eingang", "Galeriewand", "Der Titel steht neben drei gerahmten Websites. Die Wand zeigt die neuesten Einträge. Oben rechts kannst du per Zufall eine Website entdecken."],
  ["02-farbe", "Farbe beim Hover", "Ein einzelnes Bild wird farbig, sobald die Maus darüber liegt oder du es mit der Tastatur auswählst."],
  ["03-galerie", "Grosses Raster", "Zwei grosse Websites pro Reihe. Unter dem Bild stehen Titel, Tags oder Domain und ein Lesezeichen."],
  ["04-werkzeuge", "Suche und Merkliste", "Per Klick oder mit der Taste / öffnest du Suche und Tags. Das kompakte Raster zeigt drei Websites nebeneinander. Favoriten bleiben im Browser."],
  ["05-website", "Website im Fokus", "Die Website nutzt die ganze Breite. Der Direktlink bleibt oben sichtbar. Projektlinks, Tags und Design-Prompt stehen darunter."],
  ["06-smartphone", "Schmale Vorschau", "Am Desktop kannst du die Website in einem 390 Pixel breiten Fenster testen. Der Inhalt bleibt beim Wechsel an derselben Stelle."],
  ["07-url", "Website per URL", "Eine öffentliche Adresse genügt. Du kannst das Bild vor dem Veröffentlichen prüfen und den Titel automatisch übernehmen."],
  ["08-ordner", "Eigener Export", "Du kannst einen statischen Ordner auswählen, auch wenn deine Website noch keine eigene Adresse hat. Die Galerie zeigt dir vorab das gerenderte Bild."],
  ["09-mobil", "Mobiler Einstieg", "Auf kleinen Bildschirmen folgt die Galeriewand direkt unter den zwei Hauptaktionen."],
  ["10-mobil-galerie", "Mobile Galerie", "Die Websites stehen untereinander. Suche, Merkliste, Konto und Hinzufügen sind über die Symbole erreichbar."],
  ["11-mobil-url", "Mobile Eingabe", "Am Handy sitzt die Vorschau direkt unter der URL. Die restlichen Links und der Prompt lassen sich bei Bedarf aufklappen."],
  ["12-konto", "Lokale Testkonten", "Wechsle lokal zwischen drei Konten. Die Online-Version verwendet GitHub."],
  ["13-verwaltung", "Verwaltung", "Als Owner siehst du alle Websites. Mitglieder sehen nur ihre eigenen Einträge."],
  ["14-mobil-verwaltung", "Mobile Verwaltung", "Auf dem Handy liegen die Aktionen direkt unter der jeweiligen Website."],
  ["15-entfernen", "Entfernen bestätigen", "Vor dem Entfernen siehst du, welche Website betroffen ist und wie lange sie im Papierkorb bleibt."],
  ["16-papierkorb", "Papierkorb", "Du kannst entfernte Websites sieben Tage lang wiederherstellen. Bei moderierten Websites braucht es danach noch die Freigabe."],
];

const find = (id) => document.getElementById(id);
const key = "portfolio-gallery:studio-review-v1";
const votes = [...find("votes").querySelectorAll("button")];
const storageFailed = () => { find("storage").textContent = "Speichern ist hier blockiert. Kopiere dein Feedback vor dem Schliessen."; };
let feedback = {};
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved && typeof saved === "object" && !Array.isArray(saved)) feedback = saved;
} catch {
  storageFailed();
}

const number = (index) => String(index + 1).padStart(2, "0");
let current = 0;
const item = () => feedback[designs[current][0]] ?? {};
for (const [index, [, title]] of designs.entries()) {
  find("picker").add(new Option(number(index) + " · " + title, String(index)));
}

function showFeedback() {
  for (const vote of votes) vote.setAttribute("aria-pressed", String(vote.textContent === item().vote));
  const count = designs.filter(([key]) => feedback[key]?.vote || feedback[key]?.note?.trim()).length;
  find("count").textContent = count + " von " + designs.length + " bewertet";
  find("result").hidden = true;
  find("message").textContent = "";
}

function save(changes) {
  feedback[designs[current][0]] = { ...item(), ...changes };
  try {
    localStorage.setItem(key, JSON.stringify(feedback));
  } catch {
    storageFailed();
  }
  showFeedback();
}

function show(index) {
  current = (index + designs.length) % designs.length;
  const [key, title, text] = designs[current];
  find("image").src = "./images/" + key + ".jpg";
  find("image").alt = title;
  find("full").href = find("image").src;
  find("position").textContent = "Entwurf " + number(current) + " / " + designs.length;
  find("title").textContent = title;
  find("idea").textContent = text;
  find("picker").value = String(current);
  find("note").value = item().note ?? "";
  showFeedback();
}

for (const vote of votes) {
  vote.addEventListener("click", () => save({ vote: item().vote === vote.textContent ? "" : vote.textContent }));
}
find("back").addEventListener("click", () => show(current - 1));
find("next").addEventListener("click", () => show(current + 1));
find("picker").addEventListener("change", (event) => show(Number(event.target.value)));
find("note").addEventListener("input", (event) => save({ note: event.target.value }));
document.addEventListener("keydown", (event) => {
  if (event.target.matches("textarea, select") || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === "ArrowRight") show(current + 1);
  if (event.key === "ArrowLeft") show(current - 1);
});
find("copy").addEventListener("click", async () => {
  const lines = designs.flatMap(([key, title], index) => {
    const { vote, note } = feedback[key] ?? {};
    if (!vote && !note?.trim()) return [];
    return [[number(index) + " " + title, vote, note?.trim()].filter(Boolean).join(" · ")];
  });
  if (!lines.length) {
    find("message").textContent = "Wähle eine Bewertung oder schreibe eine Notiz.";
    return;
  }
  const text = ["Portfolio-Galerie · Feedback", ...lines].join("\n");
  try {
    await navigator.clipboard.writeText(text);
    find("message").textContent = "Feedback kopiert. Du kannst es jetzt in den Chat einfügen.";
  } catch {
    find("result").hidden = false;
    find("result").value = text;
    find("result").select();
    find("message").textContent = "Kopiere den markierten Text.";
  }
});
show(0);
