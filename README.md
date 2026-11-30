# BMI Web App

## Überblick

![img.png](public/assets/images/img.png)


## Nach dem Klonen oder bei geänderten Abhängigkeiten

```sh
npm ci
```

## Entwicklung

```sh
npm run dev
```

Startet den lokalen Webserver unter http://localhost:5173 und öffnet die App unter
http://localhost:5173/src/index/index.html
automatisch im Browser. Änderungen an HTML, JavaScript und CSS werden automatisch
übernommen. Tailwind läuft parallel im Watch-Modus. Mit `Strg+C` beendest du beide
Prozesse. Ist Port 5173 bereits belegt, beende zuerst den dort laufenden Server.

Falls PowerShell `npm.ps1` blockiert, verwende `npm.cmd run dev` (bzw. `npm.cmd ci`).

## Build und Veröffentlichung

```sh
npm run build
```

Erzeugt `public/css/styles.min.css`. Entwicklung und Build verwenden denselben
CSS-Pfad. Vor dem Veröffentlichen ausführen und die Ordner `src` und `public`
mit ihrer Verzeichnisstruktur bereitstellen. Die Startseite ist `src/index/index.html`.



# Projektstruktur

John - Front Page, Graphen

Jonas - Formulare, Berechnung BMI

Malte - Einstellungen (Dark Mode, Email Adresse, User, PW, PW ändern, Geschlecht, Wunsch BMI)

Jan - Gemini, lokale KI -> Auswertung von den Daten (Handlungsempfehlung, Motivation)

Alex - Datenbanken, Tabelle, API

Zilke - Hardware besorgen (Raspberry PI 5 4gb, 32gb SD )

## Datenquelle konfigurieren

In `src/shared/app-settings.js` legt `storageMode` die Datenquelle fest:

- `"local"` (Standard): Einstellungen und Gewichtseinträge im Browser speichern.
- `"db"`: API unter `/api` verwenden (Node-RED/Backend und Weiterleitung erforderlich).

Nach Änderungen die Seite neu laden. Vorhandene Daten werden nicht automatisch
zwischen lokalem Speicher und Datenbank übertragen. Passwortänderungen benötigen
den Datenbankmodus.

## Mit Docker starten

Docker Desktop starten, dann im Projektordner:

```sh
docker compose up -d --build
```

Die App läuft unter http://localhost:8080. Docker verwendet automatisch PostgreSQL
statt Browser-Speicher. Zuerst die Einstellungen speichern, dann unter forms ein
Gewicht eintragen; die Tabelle lädt die Einträge aus der Datenbank.
Browserdaten werden nicht automatisch importiert. Es gibt ein gemeinsames Profil,
noch keine Benutzeranmeldung oder Passwortverwaltung. Der Port ist nur lokal
freigegeben; dies ist kein öffentliches Internet-Deployment.

```sh
docker compose down       # Stoppen, Daten bleiben erhalten
docker compose logs api   # API-Protokoll anzeigen
```

Die Daten liegen dauerhaft im Volume `bmi_postgres_data`. `docker compose down -v`
löscht auch die Datenbank. Node-RED kann optional mit
`docker compose --profile nodered up -d` gestartet werden; die App-API läuft
unabhängig davon im Dienst `api`.

## Fertige Docker-Images weitergeben

Mit `sh scripts/export-docker.sh` werden Frontend, API und PostgreSQL als
Image-Paket nach `dist/docker` exportiert. Den gesamten Ordner weitergeben.
Die Empfänger benötigen keinen Quellcode und kein npm; die Startanleitung liegt
in `docker/INSTALL.md`. Das Paket gilt für die Architektur des Build-Rechners.

`docker-compose.images.yml` startet ausschließlich fertige Images ohne lokale
Quellcode-Mounts. Für eine Registry können `BMI_IMAGE_PREFIX` (z. B.
`ghcr.io/egj-alex/bmi-tracker`) und `BMI_IMAGE_TAG` gesetzt werden. Die entsprechenden
Frontend- und API-Images müssen vorher dort veröffentlicht worden sein.
