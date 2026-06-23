<?php
declare(strict_types=1);

// ─── Configuration ───────────────────────────────────────────────────────────
const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/1pkO4RFhg9DoEF-9g8v44yH71-HqbnjHpoSMTWKauBMs/export?format=csv&gid=0';
const CACHE_MINUTES  = 30;

// MariaDB credentials – set via environment variables or fill in directly
const DB_HOST = 'localhost';
const DB_NAME = '';          // fill in or leave empty to disable caching
const DB_USER = '';
const DB_PASS = '';

// ─── CORS & headers ──────────────────────────────────────────────────────────
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Cache-Control: public, max-age=' . (CACHE_MINUTES * 60));

// ─── Try DB cache ─────────────────────────────────────────────────────────────
function getDb(): ?PDO {
    if (DB_NAME === '') return null;
    try {
        $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        ]);
        $pdo->exec("CREATE TABLE IF NOT EXISTS hotel_cache (
            id          INT AUTO_INCREMENT PRIMARY KEY,
            json_data   LONGTEXT NOT NULL,
            created_at  DATETIME NOT NULL
        )");
        return $pdo;
    } catch (PDOException $e) {
        return null;
    }
}

function getCached(PDO $pdo): ?string {
    $cutoff = date('Y-m-d H:i:s', time() - CACHE_MINUTES * 60);
    $stmt = $pdo->prepare('SELECT json_data FROM hotel_cache WHERE created_at >= ? ORDER BY id DESC LIMIT 1');
    $stmt->execute([$cutoff]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    return $row ? $row['json_data'] : null;
}

function storeCache(PDO $pdo, string $json): void {
    $pdo->exec('DELETE FROM hotel_cache');
    $stmt = $pdo->prepare('INSERT INTO hotel_cache (json_data, created_at) VALUES (?, NOW())');
    $stmt->execute([$json]);
}

// ─── Fetch & parse CSV ────────────────────────────────────────────────────────
function fetchHotels(): array {
    $ctx = stream_context_create(['http' => [
        'timeout'       => 10,
        'ignore_errors' => true,
        'header'        => 'User-Agent: PHP/hotel-rankings',
    ]]);

    $csv = @file_get_contents(SHEET_CSV_URL, false, $ctx);
    if ($csv === false || trim($csv) === '') {
        http_response_code(502);
        echo json_encode(['error' => 'Google Sheets nicht erreichbar']);
        exit;
    }

    $lines  = array_filter(explode("\n", str_replace("\r\n", "\n", $csv)));
    $rows   = array_map(fn($l) => str_getcsv($l, ',', '"', '\\'), $lines);
    $header = array_map('trim', array_shift($rows));

    $hotels = [];
    foreach ($rows as $row) {
        if (count($row) < count($header)) continue;
        $entry = array_combine($header, array_map('trim', $row));
        if (empty($entry[$header[0]])) continue; // skip empty rows

        // Normalise keys to lowercase-underscore for JS (spaces, slashes, dashes → _)
        $normalised = [];
        foreach ($entry as $key => $val) {
            $k = strtolower(preg_replace('/[\s\/\-]+/', '_', $key));
            $normalised[$k] = $val;
        }

        // Numeric cast for all score columns
        foreach (['ambiente', 'room', 'dining', 'service', 'spa_fitness', 'quietness', 'it_factor', 'final_score'] as $numKey) {
            if (isset($normalised[$numKey]) && $normalised[$numKey] !== '') {
                $normalised[$numKey] = (float) str_replace(',', '.', $normalised[$numKey]);
            }
        }

        $hotels[] = $normalised;
    }

    return $hotels;
}

// ─── Main ─────────────────────────────────────────────────────────────────────
$pdo = getDb();

if ($pdo !== null) {
    $cached = getCached($pdo);
    if ($cached !== null) {
        echo $cached;
        exit;
    }
}

$hotels = fetchHotels();
$json   = json_encode($hotels, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

if ($pdo !== null) {
    storeCache($pdo, $json);
}

echo $json;
