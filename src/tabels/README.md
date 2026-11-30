# BMI-Tabelle

Über den Tab **Tabelle** werden gespeicherte Einträge angezeigt:
**ID, Name, Größe, Gewicht, BMI, Kategorie und Datum**.

## Verwendung

1. Profil und Größe unter **Einstellungen** speichern.
2. Gewicht unter **forms** eingeben und speichern.
3. Eintrag unter **Tabelle** ansehen.

Der BMI wird aus Gewicht und Größe berechnet. Ohne Größe bleibt er leer (`–`).
Profiländerungen verändern bestehende Einträge nicht.

## Speicher

Standardmäßig bleiben die Daten lokal im Browser gespeichert (`localStorage`).
In [`app-settings.js`](../shared/app-settings.js) kann `storageMode` von
`"local"` auf `"db"` geändert werden. Danach die Seite neu laden.

Der Datenbankmodus benötigt eine laufende API unter `/api`.
Die Tabelle lädt ihre Daten über `GET /api/bmi`.
Lokale Daten werden beim Wechsel nicht automatisch übertragen.
