# Hotel Rankings by Christoph Teufel

Persönliche Hotelbewertungen als statischer One-Pager.  
Daten kommen aus Google Sheets, Karte mit Google Maps Pins.

---

## Projektstruktur

```
hotel-rankings/
├── frontend/
│   ├── index.html     One-Pager
│   ├── app.js         Fetch, Filter, Google Maps
│   └── style.css      Tailwind + Custom Styles
├── api/
│   └── hotels.php     PHP-Proxy (Google Sheets → JSON, optionaler DB-Cache)
├── .gitignore
└── README.md
```

---

## Setup

### 1. Google Sheet vorbereiten

Das Sheet muss auf **„Jeder mit dem Link kann sehen"** gestellt sein.

Erwartete Spaltenköpfe in Zeile 1 (exakt so):

| Hotelname | Ort | Land | Bewertung | Kategorie | Kommentar | Bild-URL | Latitude | Longitude |
|-----------|-----|------|-----------|-----------|-----------|----------|----------|-----------|

- `Bewertung`: Zahl 1–10
- `Latitude` / `Longitude`: Dezimalkoordinaten (z.B. `48.8566`, `2.3522`)
- `Bild-URL`: öffentliche Bild-URL (optional)

CSV-Export-URL (bereits in `hotels.php` hinterlegt):
```
https://docs.google.com/spreadsheets/d/1pkO4RFhg9DoEF-9g8v44yH71-HqbnjHpoSMTWKauBMs/export?format=csv&gid=0
```

### 2. Google Maps API Key eintragen

In `frontend/index.html`, Zeile:
```js
window.GOOGLE_MAPS_API_KEY = 'YOUR_GOOGLE_MAPS_API_KEY';
```
→ ersetzen durch deinen Key aus der [Google Cloud Console](https://console.cloud.google.com/).  
Benötigte APIs: **Maps JavaScript API**.

### 3. API-URL anpassen (optional)

In `frontend/index.html`:
```js
window.API_URL = '../api/hotels.php';
```
Falls Frontend und API auf derselben Domain liegen (z.B. `hotel-rankings.moonlander.group`), passe den Pfad entsprechend an.

### 4. MariaDB-Cache aktivieren (optional)

In `api/hotels.php` die Konstanten ausfüllen:
```php
const DB_NAME = 'dein_datenbankname';
const DB_USER = 'dein_benutzer';
const DB_PASS = 'dein_passwort';
```
Bleibt `DB_NAME` leer, wird der Cache übersprungen und jeder Request ruft Google Sheets direkt ab.

---

## Deployment auf all-inkl.com (SFTP)

**Server:** `w01eb822.kasserver.com`  
**Zielverzeichnis:** `/www/htdocs/w01eb822/hotel-rankings/`

```
SFTP-Upload:
  frontend/index.html   → /www/htdocs/w01eb822/hotel-rankings/index.html
  frontend/app.js       → /www/htdocs/w01eb822/hotel-rankings/app.js
  frontend/style.css    → /www/htdocs/w01eb822/hotel-rankings/style.css
  api/hotels.php        → /www/htdocs/w01eb822/hotel-rankings/api/hotels.php
```

Falls Frontend und API auf getrennten (Sub-)Domains liegen:
- `hotels.php` → separate Domain/Subdomain  
- `API_URL` in `index.html` auf die vollständige URL anpassen  
- `hotels.php` gibt `Access-Control-Allow-Origin: *` zurück → kein CORS-Problem

---

## Lokale Vorschau

Da kein Build-Step nötig ist, genügt ein einfacher lokaler Server:

```bash
cd frontend
php -S localhost:8000
# oder
python3 -m http.server 8000
```

Dann unter `http://localhost:8000` aufrufen.  
**Achtung:** `hotels.php` läuft nur unter PHP, nicht als statische Datei. Für lokales Testing am einfachsten MAMP/XAMPP oder den PHP built-in Server im Projektroot:

```bash
php -S localhost:8000 -t .
# API: http://localhost:8000/api/hotels.php
# Frontend: http://localhost:8000/frontend/
```

---

## Tech Stack

| Komponente | Detail |
|------------|--------|
| Frontend | HTML + Tailwind CSS (CDN) + Vanilla JS |
| Backend | PHP 8.5, PDO (MariaDB 10.6) |
| Datenquelle | Google Sheets (CSV-Export) |
| Karte | Google Maps JavaScript API |
| Hosting | all-inkl.com Shared Hosting |
| Deployment | SFTP (kein SSH, kein Node.js) |
| Versionskontrolle | GitHub |
