# BMI Tracker mit Docker

Docker Desktop (bzw. Docker Engine mit Compose) muss laufen.
Das Image-Archiv und `compose.yml` in denselben Ordner legen.
Das Archiv muss zur Prozessorarchitektur passen: aarch64/arm64 für Apple Silicon
und ARM-Geräte, x86_64/amd64 für die meisten Windows-/Linux-PCs.

```sh
docker load -i bmi-tracker-aarch64.tar
# Den Dateinamen bei einer anderen Architektur entsprechend anpassen.
docker compose up -d
```

App öffnen: http://localhost:8080

Zuerst Profil und Größe in den Einstellungen speichern, dann Gewicht eingeben.
Jede Installation verwendet eine eigene Datenbank; vorhandene Daten anderer
Installationen oder Browser werden nicht mitgeliefert.

```sh
docker compose down
```

Die Daten bleiben beim Stoppen im Docker-Volume erhalten. `down -v` löscht sie.
Es gibt ein gemeinsames Profil ohne Benutzeranmeldung; der Zugriff ist lokal.
