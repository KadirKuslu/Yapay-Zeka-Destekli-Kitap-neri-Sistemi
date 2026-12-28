<?php
declare(strict_types=1);

$requestPath = rawurldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');

if ($requestPath === '/api.php') {
    require __DIR__ . '/api.php';
    return true;
}

if (preg_match('/\.php$/i', $requestPath) || $requestPath === '/data' || str_starts_with($requestPath, '/data/')
    || $requestPath === '/database' || str_starts_with($requestPath, '/database/')) {
    http_response_code(404);
    exit;
}

$root = realpath(__DIR__);
$requestedFile = realpath($root . DIRECTORY_SEPARATOR . ltrim(str_replace('/', DIRECTORY_SEPARATOR, $requestPath), DIRECTORY_SEPARATOR));
if ($requestedFile !== false) {
    $rootPrefix = $root . DIRECTORY_SEPARATOR;
    if ($requestedFile !== $root && stripos($requestedFile, $rootPrefix) !== 0) {
        http_response_code(403);
        exit;
    }
}

return false;
