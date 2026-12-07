# Wer ist es?

Starte die Web-App im Projektordner mit `npm start` und öffne `http://localhost:3000`.
Die App benötigt Node.js und läuft ohne zusätzliche Pakete.

## Buchreihen und Figuren ergänzen

Öffne `public/buchreihen.json`. Ergänze eine Figur unter `characters` oder füge
ein weiteres Objekt in die Liste `series` ein. Eine neue Reihe kann so aussehen.

```json
{
  "title": "Meine neue Buchreihe",
  "color": "#475d80",
  "characters": {
    "luna-mond": "Luna Mond",
    "noah": "Noah"
  }
}
```

Links steht die eindeutige ID, rechts der Name, den die App anzeigt. Verwende für
IDs Kleinbuchstaben von a bis z, Ziffern und einzelne Bindestriche zwischen
Wortteilen. Lass die IDs bestehender Figuren gleich, damit geteilte Links
weiter funktionieren. `color` ist optional. In `defaultSelection` stehen die
IDs, die beim Öffnen der Auswahl vorausgewählt sind. Ohne dieses Feld
wählt die App die ersten 16 verfügbaren Figuren.

## Charakterbilder

Lege die Bilder direkt in `public/characters/`. Der Dateiname entspricht der ID
der Figur, zum Beispiel `luna-mond.webp` oder `noah.jpg`. Die App erkennt
`.jpg`, `.jpeg`, `.png`, `.webp` und `.avif` automatisch. Verwende pro Figur
eine Bilddatei. Bei fehlenden Bildern zeigt die App die Initialen.

Lade die App nach Änderungen an der JSON-Datei oder den Bildern im Browser neu.

## Gemeinsam spielen

Wähle mindestens 16 Figuren. Beim Erstellen zieht die App 16 Figuren aus dieser
Auswahl für das 4×4-Brett. Teile dann den Brett-Link.
Beide Personen spielen mit derselben Figurenauswahl. Die App mischt die Karten pro
Tab und behält die Reihenfolge beim Neuladen bei. Jede Person zieht eine eigene
geheime Karte und dreht die Figuren auf dem eigenen Brett um. Fragen und Tipps tauscht
ihr im Gespräch aus.

Damit ein Link auf zwei Geräten funktioniert, muss die App von beiden erreichbar sein.
Im selben WLAN kannst du sie mit `HOST=0.0.0.0 npm start` starten. Öffne sie dann über
die WLAN-IP des Macs mit Port `3000` und kopiere den Brett-Link von dort.

## Auf GitHub Pages veröffentlichen

In GitHub unter **Settings → Pages** als Quelle **Deploy from a branch** wählen,
dann den Branch mit der App (z. B. `main`) und den Ordner **/ (root)** auswählen.
Die `index.html` im Repository-Hauptordner öffnet die App in `public/` und
übernimmt dabei auch den Brett-Link. GitHub Pages liefert die statischen Dateien
aus. Für die veröffentlichte App ist `npm start` nicht nötig.
