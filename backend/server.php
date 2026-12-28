<?php

/**
 * Local dev router for: php -S 127.0.0.1:8000 -t public server.php
 * (or: php artisan serve, which uses this file automatically)
 *
 * Adds CORS headers for static files under /storage (and other public assets)
 * so Flutter Web (localhost:*) can load images during development.
 *
 * NOTE: PHP's built-in server serves existing files under the public/ docroot
 * directly and bypasses this router. If public/storage is a real symlink/junction,
 * image requests will bypass this script and miss CORS headers. For local dev,
 * either remove the public/storage link and let this router serve /storage/*
 * from storage/app/public, or serve the backend through Apache (which uses
 * public/.htaccess for CORS).
 */
$uri = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '');
$public = __DIR__ . '/public';

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowOrigin = preg_match('#^https?://(localhost|127\.0\.0\.1)(:\d+)?$#', $origin) ? $origin : '';

$sendCors = static function () use ($allowOrigin): void {
    if ($allowOrigin !== '') {
        header('Access-Control-Allow-Origin: ' . $allowOrigin);
        header('Access-Control-Allow-Methods: GET, OPTIONS');
        header('Access-Control-Allow-Headers: Origin, Content-Type, Accept');
        header('Vary: Origin');
    }
};

$serveFile = static function (string $path) use ($sendCors): void {
    $sendCors();
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
    $mime = function_exists('mime_content_type') ? mime_content_type($path) : 'application/octet-stream';
    header('Content-Type: ' . ($mime ?: 'application/octet-stream'));
    header('Content-Length: ' . filesize($path));
    readfile($path);
    exit;
};

// Serve /storage/* from storage/app/public directly (works even without public/storage symlink).
if ($uri !== '/' && preg_match('#^/storage/(.+)$#', $uri, $m)) {
    $storageRoot = realpath(__DIR__ . '/storage/app/public');
    $storageFile = realpath(__DIR__ . '/storage/app/public/' . $m[1]);
    if ($storageRoot !== false && $storageFile !== false && str_starts_with($storageFile, $storageRoot) && is_file($storageFile)) {
        $serveFile($storageFile);
    }
}

$file = realpath($public . $uri);
$publicRoot = realpath($public);
if ($uri !== '/' && $file !== false && $publicRoot !== false && str_starts_with($file, $publicRoot) && is_file($file)) {
    $serveFile($file);
}

require_once $public . '/index.php';
