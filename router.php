<?php
// Built-in server router: serves frontend/ as webroot + executes api/hotels.php
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

// Root → frontend index
if ($path === '/' || $path === '/index.html') {
    header('Content-Type: text/html; charset=utf-8');
    readfile(__DIR__ . '/frontend/index.html');
    exit;
}

// API
if ($path === '/api/hotels.php') {
    include __DIR__ . '/api/hotels.php';
    exit;
}

// Static frontend assets: map /foo.css → /frontend/foo.css
$file = __DIR__ . '/frontend' . $path;
if (file_exists($file) && is_file($file)) {
    $ext  = strtolower(pathinfo($file, PATHINFO_EXTENSION));
    $mime = match($ext) {
        'css'  => 'text/css; charset=utf-8',
        'js'   => 'application/javascript; charset=utf-8',
        'png'  => 'image/png',
        'jpg', 'jpeg' => 'image/jpeg',
        'svg'  => 'image/svg+xml',
        'ico'  => 'image/x-icon',
        'woff2'=> 'font/woff2',
        default => 'text/plain',
    };
    header('Content-Type: ' . $mime);
    readfile($file);
    exit;
}

http_response_code(404);
echo '404 Not Found';
