# Friseurmobil Kasse – Anleitung

Offline-fähige Web-App (PWA) für das iPad. Reines HTML, CSS und JavaScript, keine
Fremdbibliotheken, keine Internetverbindung im Betrieb nötig. Alle Daten liegen in
der IndexedDB des iPads.

## Inhalt des Ordners

| Datei | Zweck |
|---|---|
| `index.html` | Startseite der App |
| `css/app.css` | Gestaltung (iPad-Querformat, große Touch-Flächen) |
| `js/app.js` | Oberfläche und Abläufe |
| `js/db.js` | Datenspeicherung (IndexedDB) |
| `js/pdf.js` | PDF-Erzeugung für den Tagesabschluss |
| `js/tse.js` | vorbereitete TSE-Schnittstelle (noch nicht angebunden) |
| `sw.js` | Service Worker: speichert alle Dateien für den Offline-Betrieb |
| `manifest.json`, `icons/` | App-Name „Friseurmobil Kasse“ und Icons |

## 1. Auf GitHub Pages hochladen

1. Auf github.com anmelden und oben rechts **+ › New repository** wählen.
2. Namen vergeben, z. B. `kasse`, Sichtbarkeit **Public**, **Create repository**.
   (GitHub Pages ist im kostenlosen Tarif nur für öffentliche Repositories
   verfügbar. Öffentlich ist dann nur der Programmcode – Verkäufe und
   Kundendaten liegen ausschließlich auf dem iPad.)
3. Im leeren Repository auf **uploading an existing file** klicken.
4. Die ZIP-Datei entpacken und den **Inhalt** des Ordners `friseurmobil-kasse`
   (also `index.html`, `sw.js`, `manifest.json`, `.nojekyll` sowie die Ordner
   `css`, `js`, `icons`) in das Browserfenster ziehen. `index.html` muss direkt
   auf der obersten Ebene liegen. **Commit changes** klicken.
5. **Settings › Pages** öffnen. Unter „Build and deployment“ bei *Source*
   **Deploy from a branch** wählen, Branch **main**, Ordner **/ (root)**, **Save**.
6. Nach ein bis zwei Minuten steht dort die Adresse, z. B.
   `https://DEINNAME.github.io/kasse/`.

## 2. Auf dem iPad installieren

1. Die Adresse auf dem iPad in **Safari** öffnen (nicht Chrome), dabei online sein.
2. **Teilen-Symbol › Zum Home-Bildschirm › Hinzufügen**.
3. Die App **einmal vom Home-Bildschirm starten, solange das iPad online ist**.
   Dabei werden alle Dateien gespeichert.
4. Test: Flugmodus einschalten, App schließen und neu öffnen. Sie muss ohne
   Internet starten (Kontrolle: Administration › Einstellungen › Über ›
   „Offline-Betrieb: aktiv“).
5. Das iPad im Querformat verwenden. Vom Home-Bildschirm startet die App ohne
   Safari-Leisten im Vollbild.

Wichtig: Safari und die App auf dem Home-Bildschirm haben **getrennte
Datenspeicher**. Immer die App vom Home-Bildschirm benutzen.

## 3. Erste Schritte

- **Administration › Einstellungen › Beleg**: Steuernummer oder USt-IdNr.
  eintragen, Logo wählen.
- **Administration › Einstellungen › Registrierkasse**: nächste Belegnummer
  (z. B. 314) und nächsten Tagesabschluss (z. B. 50) setzen, um an die
  bisherige Kasse anzuschließen.
- **Administration › Produkte bearbeiten**: Preise ergänzen und Fotos wählen.
  Produkte ohne Preis fragen den Preis beim Verkauf ab.
- **Administration › Sicherung**: nach jedem Tagesabschluss eine Sicherung
  erstellen und außerhalb des iPads ablegen.

## 4. App später aktualisieren

Geänderte Dateien im Repository ersetzen und in `sw.js` die Zeile
`const VERSION = 'fm-kasse-1.0.0';` hochzählen (z. B. `1.0.1`). Beim nächsten
Start mit Internet lädt das iPad die neue Fassung. Die gespeicherten Daten
bleiben erhalten.

## 5. Wichtige Hinweise

- **TSE fehlt noch.** Die Schnittstelle in `js/tse.js` ist vorbereitet, aber
  nicht angebunden. Belege werden ohne Signatur gespeichert und so
  gekennzeichnet. Für Bargeschäfte mit einer elektronischen Kasse verlangt die
  Kassensicherungsverordnung eine zertifizierte TSE und die Meldung der Kasse
  beim Finanzamt. Bitte vor dem Echtbetrieb mit dem Steuerberater klären.
- **Cloud-TSE braucht Internet.** Eine Anbindung an fiskaly signiert online;
  ein vollständig offline arbeitendes iPad kann dann nicht signieren.
- **Daten nur auf dem iPad.** Wird die App gelöscht oder werden die
  Website-Daten entfernt, sind die Daten ohne Sicherung verloren.
- **Belege sind unveränderlich.** Korrekturen erfolgen über einen
  Storno-Beleg (Verkäufe › Beleg antippen › Stornieren).
- **Drucken** läuft über den iPad-Druckdialog (AirPrint). Bon-Drucker mit
  eigener Schnittstelle (Bluetooth/ESC-POS) werden nicht angesteuert.

## Übungsmodus (ab Version 1.6.0)

Administration › Einstellungen › Übungsmodus › „Übungsmodus starten".

- Produkte, Rabatte, Mitarbeiter und Einstellungen werden aus der echten Kasse übernommen, die Belegliste ist leer.
- Oben steht ein orangefarbener Balken. Belege tragen die Nummer „ÜB-…" und den Vermerk „Übungsbeleg".
- Übungsdaten liegen in einer eigenen Datenbank. Echte Verkäufe, Belegnummern, Berichte und die Cloud-Sicherung bleiben unberührt.
- Beenden über „Beenden" im Balken (Admin-PIN nötig). Dabei wird alles Geübte gelöscht.

## Geräte-Abgleich (ab Version 1.9.0)

Alle Geräte zeigen denselben Stand: Verkäufe, Stornos, Tagesabschlüsse, Produkte, Preise,
Rabatte, Mitarbeiter, Design und Einstellungen. Jedes Gerät arbeitet weiter offline und
holt den Abgleich nach, sobald Internet da ist. Technik: `js/sync.js`, Server-Teil im
Vermittlungsdienst (`cloud/kasse-drive/index.ts`, Routen `sync-*` und `pair-*`),
Tabellen in `cloud/sync-schema.sql`.

1. **Am iPad im Laden** (Hauptkasse): Administration › Einstellungen › Geräte-Abgleich ›
   „Dieses Gerät als Hauptkasse festlegen“. Vorher wird automatisch eine Sicherung in
   Google Drive abgelegt; auf dem iPad wird nichts verändert.
2. Am iPad „Weiteres Gerät koppeln (Code anzeigen)“ tippen.
3. **Am neuen Gerät** die Kasse öffnen: Einstellungen › Geräte-Abgleich › „Mit
   Kopplungscode verbinden“, Code eingeben. Das Gerät übernimmt den Stand der Hauptkasse.

Regeln: Ein neues Gerät lädt seinen eigenen (leeren) Stand nie hoch. Belege werden im
Abgleich nie gelöscht und nie durch einen anderen Beleg ersetzt; vergeben zwei Geräte ohne
Internet dieselbe Belegnummer, bekommt der spätere eine neue Nummer. Tagesabschlüsse und
das Wiederherstellen von Sicherungen gehen nur an der Hauptkasse. Jede überschriebene
Fassung bleibt auf dem Server in `kasse_sync_history` erhalten. Ein eigenes
Bildschirmschoner-Video wird nicht abgeglichen.
