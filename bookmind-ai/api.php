<?php
declare(strict_types=1);

require_once __DIR__ . '/api/database.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$isHttps = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
session_set_cookie_params([
    'httponly' => true,
    'secure' => $isHttps,
    'samesite' => 'Lax',
    'path' => '/',
]);
session_start();
$_SESSION['csrf_token'] ??= bin2hex(random_bytes(32));

function respond(array $data, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    exit;
}

function failRequest(string $message, int $status = 400): never
{
    respond(['error' => $message], $status);
}

function requestBody(): array
{
    $contents = file_get_contents('php://input');
    $data = $contents === false || $contents === '' ? [] : json_decode($contents, true);
    if (!is_array($data)) {
        failRequest('Invalid JSON request body.');
    }
    return $data;
}

function requireUser(PDO $pdo): array
{
    $id = $_SESSION['user_id'] ?? null;
    if (!is_string($id)) {
        failRequest('Bu işlem için giriş yapmalısın.', 401);
    }
    $statement = $pdo->prepare('SELECT id, name, username, email, avatar, role, goal, created_at FROM users WHERE id = :id');
    $statement->execute([':id' => $id]);
    $user = $statement->fetch();
    if (!$user) {
        session_destroy();
        failRequest('Oturum bulunamadı. Yeniden giriş yapmalısın.', 401);
    }
    return $user;
}

function requireAdmin(PDO $pdo): array
{
    $user = requireUser($pdo);
    if ($user['role'] !== 'admin') {
        failRequest('Bu işlem için yönetici yetkisi gerekiyor.', 403);
    }
    return $user;
}

function userView(PDO $pdo, array $user): array
{
    $id = $user['id'];
    $collections = $pdo->prepare('SELECT book_id, collection FROM user_books WHERE user_id = :user_id');
    $collections->execute([':user_id' => $id]);
    $favoriteIds = [];
    $readingIds = [];
    $readIds = [];
    foreach ($collections->fetchAll() as $row) {
        if ($row['collection'] === 'favorite') {
            $favoriteIds[] = $row['book_id'];
        } elseif ($row['collection'] === 'reading') {
            $readingIds[] = $row['book_id'];
        } elseif ($row['collection'] === 'read') {
            $readIds[] = $row['book_id'];
        }
    }

    $ratingsStatement = $pdo->prepare('SELECT book_id, rating FROM reviews WHERE user_id = :user_id');
    $ratingsStatement->execute([':user_id' => $id]);
    $ratings = [];
    foreach ($ratingsStatement->fetchAll() as $row) {
        $ratings[$row['book_id']] = (int) $row['rating'];
    }

    $notificationStatement = $pdo->prepare(
        'SELECT id, message, created_at, is_read FROM notifications WHERE user_id = :user_id ORDER BY created_at DESC LIMIT 8'
    );
    $notificationStatement->execute([':user_id' => $id]);
    $notifications = array_map(static fn(array $row): array => [
        'id' => $row['id'],
        'message' => $row['message'],
        'createdAt' => $row['created_at'],
        'read' => (bool) $row['is_read'],
    ], $notificationStatement->fetchAll());

    return [
        'id' => $user['id'],
        'name' => $user['name'],
        'username' => $user['username'],
        'email' => $user['email'],
        'avatar' => $user['avatar'],
        'role' => $user['role'],
        'goal' => (int) $user['goal'],
        'createdAt' => $user['created_at'],
        'favorites' => $favoriteIds,
        'readingList' => $readingIds,
        'readBooks' => $readIds,
        'ratings' => $ratings,
        'notifications' => $notifications,
    ];
}

function listBooks(PDO $pdo): array
{
    $rows = $pdo->query(
        'SELECT id, title, author, description, year, category, tags, cover, isbn, rating, rating_count, custom, added_at
         FROM books ORDER BY custom DESC, title COLLATE NOCASE'
    )->fetchAll();
    return array_map(static function (array $book): array {
        $tags = json_decode($book['tags'], true);
        return [
            'id' => $book['id'],
            'title' => $book['title'],
            'author' => $book['author'],
            'description' => $book['description'],
            'year' => (int) $book['year'],
            'category' => $book['category'],
            'tags' => is_array($tags) ? $tags : [],
            'cover' => $book['cover'],
            'isbn' => $book['isbn'],
            'rating' => (float) $book['rating'],
            'ratingCount' => (int) $book['rating_count'],
            'custom' => (bool) $book['custom'],
            'addedAt' => $book['added_at'],
        ];
    }, $rows);
}

function listReviews(PDO $pdo): array
{
    $rows = $pdo->query(
        'SELECT r.id, r.user_id, u.name AS user_name, r.book_id, r.rating, r.text, r.updated_at
         FROM reviews r JOIN users u ON u.id = r.user_id ORDER BY r.updated_at DESC'
    )->fetchAll();
    return array_map(static fn(array $review): array => [
        'id' => $review['id'],
        'userId' => $review['user_id'],
        'userName' => $review['user_name'],
        'bookId' => $review['book_id'],
        'rating' => (int) $review['rating'],
        'text' => $review['text'],
        'updatedAt' => $review['updated_at'],
    ], $rows);
}

function addNotification(PDO $pdo, string $userId, string $message): void
{
    $statement = $pdo->prepare(
        'INSERT INTO notifications (id, user_id, message, created_at) VALUES (:id, :user_id, :message, :created_at)'
    );
    $statement->execute([
        ':id' => bin2hex(random_bytes(12)),
        ':user_id' => $userId,
        ':message' => $message,
        ':created_at' => gmdate(DATE_ATOM),
    ]);
}

try {
    $pdo = database();
    $action = (string) ($_GET['action'] ?? '');
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($action === 'bootstrap' && $method === 'GET') {
        $user = null;
        $adminUsers = null;
        if (isset($_SESSION['user_id'])) {
            $statement = $pdo->prepare('SELECT id, name, username, email, avatar, role, goal, created_at FROM users WHERE id = :id');
            $statement->execute([':id' => $_SESSION['user_id']]);
            $record = $statement->fetch();
            if ($record) {
                $user = userView($pdo, $record);
                if ($record['role'] === 'admin') {
                    $adminUsers = $pdo->query(
                        'SELECT id, name, username, email, avatar, role, goal, created_at FROM users ORDER BY created_at DESC'
                    )->fetchAll();
                    $adminUsers = array_map(static fn(array $item): array => [
                        'id' => $item['id'], 'name' => $item['name'], 'username' => $item['username'], 'email' => $item['email'],
                        'avatar' => $item['avatar'], 'role' => $item['role'], 'goal' => (int) $item['goal'],
                        'createdAt' => $item['created_at'],
                    ], $adminUsers);
                }
            } else {
                unset($_SESSION['user_id']);
            }
        }
        $response = [
            'books' => listBooks($pdo),
            'reviews' => listReviews($pdo),
            'user' => $user,
            'csrfToken' => $_SESSION['csrf_token'],
        ];
        if ($adminUsers !== null) {
            $response['users'] = $adminUsers;
        }
        respond($response);
    }

    if ($method !== 'POST') {
        failRequest('Unsupported request method.', 405);
    }
    $csrf = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($csrf) || !hash_equals((string) $_SESSION['csrf_token'], $csrf)) {
        failRequest('Güvenlik anahtarı yenilendi; sayfayı yenileyip tekrar dene.', 419);
    }
    $body = requestBody();

    switch ($action) {
        case 'auth/register':
            $name = trim((string) ($body['name'] ?? ''));
            $email = strtolower(trim((string) ($body['email'] ?? '')));
            $username = strtolower(trim((string) ($body['username'] ?? '')));
            $password = (string) ($body['password'] ?? '');
            if (mb_strlen($name) < 2 || mb_strlen($name) > 80) {
                failRequest('Ad 2 ile 80 karakter arasında olmalı.');
            }
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                failRequest('Geçerli bir e-posta adresi gir.');
            }
            if ($username !== '' && !preg_match('/^[a-z0-9._-]{3,24}$/', $username)) {
                failRequest('Kullanıcı adı 3-24 karakter olmalı; harf, rakam, nokta, tire ve alt çizgi kullanabilirsin.');
            }
            if (strlen($password) < 8 || strlen($password) > 200) {
                failRequest('Şifre en az 8 karakter olmalı.');
            }
            if ($username === '') {
                $username = availableUsername($pdo, $email);
            }
            try {
                $statement = $pdo->prepare(
                    'INSERT INTO users (id, name, username, email, password_hash, role, goal, created_at)
                     VALUES (:id, :name, :username, :email, :password_hash, :role, :goal, :created_at)'
                );
                $statement->execute([
                    ':id' => bin2hex(random_bytes(16)),
                    ':name' => $name,
                    ':username' => $username,
                    ':email' => $email,
                    ':password_hash' => password_hash($password, PASSWORD_DEFAULT),
                    ':role' => 'user',
                    ':goal' => 12,
                    ':created_at' => gmdate(DATE_ATOM),
                ]);
            } catch (PDOException $error) {
                if (str_contains(strtolower($error->getMessage()), 'unique')) {
                    $emailExists = $pdo->prepare('SELECT 1 FROM users WHERE email = :email COLLATE NOCASE');
                    $emailExists->execute([':email' => $email]);
                    failRequest(
                        $emailExists->fetchColumn() ? 'Bu e-posta adresi zaten kayıtlı.' : 'Bu kullanıcı adı zaten kullanımda.',
                        409
                    );
                }
                throw $error;
            }
            $recordStatement = $pdo->prepare('SELECT id, name, username, email, avatar, role, goal, created_at FROM users WHERE email = :email');
            $recordStatement->execute([':email' => $email]);
            $record = $recordStatement->fetch();
            session_regenerate_id(true);
            $_SESSION['user_id'] = $record['id'];
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
            respond(['user' => userView($pdo, $record), 'csrfToken' => $_SESSION['csrf_token']], 201);

        case 'auth/login':
            $identifier = trim((string) ($body['identifier'] ?? $body['email'] ?? ''));
            $password = (string) ($body['password'] ?? '');
            if ($identifier === '') {
                failRequest('Kullanıcı adı veya e-posta adresi gir.');
            }
            if (filter_var($identifier, FILTER_VALIDATE_EMAIL)) {
                $statement = $pdo->prepare(
                    'SELECT id, name, username, email, avatar, role, goal, created_at, password_hash
                     FROM users WHERE email = :identifier COLLATE NOCASE'
                );
            } else {
                $statement = $pdo->prepare(
                    'SELECT id, name, username, email, avatar, role, goal, created_at, password_hash
                     FROM users WHERE username = :identifier COLLATE NOCASE'
                );
            }
            $statement->execute([':identifier' => $identifier]);
            $record = $statement->fetch();
            if (!$record || !password_verify($password, $record['password_hash'])) {
                failRequest('Kullanıcı adı/e-posta veya şifre hatalı.', 401);
            }
            session_regenerate_id(true);
            $_SESSION['user_id'] = $record['id'];
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
            unset($record['password_hash']);
            respond(['user' => userView($pdo, $record), 'csrfToken' => $_SESSION['csrf_token']]);

        case 'auth/logout':
            $_SESSION = [];
            if (ini_get('session.use_cookies')) {
                $params = session_get_cookie_params();
                setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
            }
            session_destroy();
            respond(['ok' => true]);

        case 'collections/toggle':
            $user = requireUser($pdo);
            $bookId = (string) ($body['bookId'] ?? '');
            $collection = (string) ($body['collection'] ?? '');
            if (!in_array($collection, ['favorite', 'reading'], true)) {
                failRequest('Geçersiz kitap listesi.');
            }
            $book = $pdo->prepare('SELECT title FROM books WHERE id = :id');
            $book->execute([':id' => $bookId]);
            $title = $book->fetchColumn();
            if ($title === false) {
                failRequest('Kitap bulunamadı.', 404);
            }
            $exists = $pdo->prepare('SELECT 1 FROM user_books WHERE user_id = :user_id AND book_id = :book_id AND collection = :collection');
            $exists->execute([':user_id' => $user['id'], ':book_id' => $bookId, ':collection' => $collection]);
            $added = !$exists->fetchColumn();
            if ($added) {
                $insert = $pdo->prepare('INSERT INTO user_books (user_id, book_id, collection, created_at) VALUES (:user_id, :book_id, :collection, :created_at)');
                $insert->execute([':user_id' => $user['id'], ':book_id' => $bookId, ':collection' => $collection, ':created_at' => gmdate(DATE_ATOM)]);
                addNotification($pdo, $user['id'], $title . ($collection === 'favorite' ? ' favorilerine eklendi.' : ' okuma listene eklendi.'));
            } else {
                $delete = $pdo->prepare('DELETE FROM user_books WHERE user_id = :user_id AND book_id = :book_id AND collection = :collection');
                $delete->execute([':user_id' => $user['id'], ':book_id' => $bookId, ':collection' => $collection]);
            }
            respond(['added' => $added]);

        case 'collections/mark-read':
            $user = requireUser($pdo);
            $bookId = (string) ($body['bookId'] ?? '');
            $book = $pdo->prepare('SELECT 1 FROM books WHERE id = :id');
            $book->execute([':id' => $bookId]);
            if (!$book->fetchColumn()) {
                failRequest('Kitap bulunamadı.', 404);
            }
            $insert = $pdo->prepare('INSERT OR IGNORE INTO user_books (user_id, book_id, collection, created_at) VALUES (:user_id, :book_id, :collection, :created_at)');
            $insert->execute([':user_id' => $user['id'], ':book_id' => $bookId, ':collection' => 'read', ':created_at' => gmdate(DATE_ATOM)]);
            $delete = $pdo->prepare('DELETE FROM user_books WHERE user_id = :user_id AND book_id = :book_id AND collection = :collection');
            $delete->execute([':user_id' => $user['id'], ':book_id' => $bookId, ':collection' => 'reading']);
            respond(['ok' => true]);

        case 'reviews/save':
            $user = requireUser($pdo);
            $bookId = (string) ($body['bookId'] ?? '');
            $rating = filter_var($body['rating'] ?? null, FILTER_VALIDATE_INT);
            $text = trim((string) ($body['text'] ?? ''));
            if ($rating === false || $rating < 1 || $rating > 5 || mb_strlen($text) > 800) {
                failRequest('Puan 1–5 arasında, yorum en fazla 800 karakter olmalı.');
            }
            $book = $pdo->prepare('SELECT title FROM books WHERE id = :id');
            $book->execute([':id' => $bookId]);
            $title = $book->fetchColumn();
            if ($title === false) {
                failRequest('Kitap bulunamadı.', 404);
            }
            $existing = $pdo->prepare('SELECT 1 FROM reviews WHERE user_id = :user_id AND book_id = :book_id');
            $existing->execute([':user_id' => $user['id'], ':book_id' => $bookId]);
            $isNew = !$existing->fetchColumn();
            $statement = $pdo->prepare(
                'INSERT INTO reviews (id, user_id, book_id, rating, text, updated_at)
                 VALUES (:id, :user_id, :book_id, :rating, :text, :updated_at)
                 ON CONFLICT(user_id, book_id) DO UPDATE SET rating = excluded.rating, text = excluded.text, updated_at = excluded.updated_at'
            );
            $statement->execute([
                ':id' => bin2hex(random_bytes(12)),
                ':user_id' => $user['id'],
                ':book_id' => $bookId,
                ':rating' => $rating,
                ':text' => $text,
                ':updated_at' => gmdate(DATE_ATOM),
            ]);
            if ($isNew) {
                addNotification($pdo, $user['id'], $title . ' için değerlendirmen kaydedildi.');
            }
            respond(['ok' => true]);

        case 'reviews/delete':
            $user = requireUser($pdo);
            $reviewId = (string) ($body['reviewId'] ?? '');
            $statement = $pdo->prepare('SELECT id, user_id FROM reviews WHERE id = :id');
            $statement->execute([':id' => $reviewId]);
            $review = $statement->fetch();
            if (!$review) {
                failRequest('Yorum bulunamadı.', 404);
            }
            if ($review['user_id'] !== $user['id'] && $user['role'] !== 'admin') {
                failRequest('Bu yorumu silme yetkin yok.', 403);
            }
            $delete = $pdo->prepare('DELETE FROM reviews WHERE id = :id');
            $delete->execute([':id' => $reviewId]);
            respond(['ok' => true]);

        case 'notifications/read':
            $user = requireUser($pdo);
            $statement = $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE user_id = :user_id');
            $statement->execute([':user_id' => $user['id']]);
            respond(['ok' => true]);

        case 'profile/update':
            $user = requireUser($pdo);
            $name = trim((string) ($body['name'] ?? $user['name']));
            $avatar = trim((string) ($body['avatar'] ?? $user['avatar']));
            $goal = filter_var($body['goal'] ?? $user['goal'], FILTER_VALIDATE_INT);
            if (mb_strlen($name) < 2 || mb_strlen($name) > 80 || $goal === false || $goal < 1 || $goal > 365) {
                failRequest('Ad 2–80 karakter, yıllık hedef 1–365 arasında olmalı.');
            }
            if ($avatar !== '' && !filter_var($avatar, FILTER_VALIDATE_URL)) {
                failRequest('Avatar için geçerli bir görsel URL’si gir.');
            }
            $statement = $pdo->prepare('UPDATE users SET name = :name, avatar = :avatar, goal = :goal WHERE id = :id');
            $statement->execute([':name' => $name, ':avatar' => $avatar, ':goal' => $goal, ':id' => $user['id']]);
            respond(['user' => userView($pdo, array_merge($user, ['name' => $name, 'avatar' => $avatar, 'goal' => $goal]))]);

        case 'books/save':
            requireAdmin($pdo);
            $id = trim((string) ($body['id'] ?? ''));
            $title = trim((string) ($body['title'] ?? ''));
            $author = trim((string) ($body['author'] ?? ''));
            $description = trim((string) ($body['description'] ?? ''));
            $category = trim((string) ($body['category'] ?? ''));
            $year = filter_var($body['year'] ?? null, FILTER_VALIDATE_INT);
            $tags = $body['tags'] ?? null;
            if ($id === '' || mb_strlen($title) < 1 || mb_strlen($title) > 200 || mb_strlen($author) < 1 || mb_strlen($author) > 160
                || $year === false || $year < 1000 || $year > 2200 || $category === '' || mb_strlen($description) > 3000
                || !is_array($tags) || count($tags) > 20) {
                failRequest('Kitap bilgilerini kontrol et.');
            }
            $existing = $pdo->prepare('SELECT rating, rating_count, added_at FROM books WHERE id = :id');
            $existing->execute([':id' => $id]);
            $previous = $existing->fetch();
            $statement = $pdo->prepare(
                'INSERT INTO books (id, title, author, description, year, category, tags, cover, isbn, rating, rating_count, custom, added_at)
                 VALUES (:id, :title, :author, :description, :year, :category, :tags, :cover, :isbn, :rating, :rating_count, 1, :added_at)
                 ON CONFLICT(id) DO UPDATE SET title = excluded.title, author = excluded.author, description = excluded.description,
                   year = excluded.year, category = excluded.category, tags = excluded.tags, cover = excluded.cover, custom = 1'
            );
            $statement->execute([
                ':id' => $id,
                ':title' => $title,
                ':author' => $author,
                ':description' => $description,
                ':year' => $year,
                ':category' => $category,
                ':tags' => json_encode(array_values(array_unique(array_map('strval', $tags))), JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
                ':cover' => trim((string) ($body['cover'] ?? '')),
                ':isbn' => trim((string) ($body['isbn'] ?? '')),
                ':rating' => $previous ? (float) $previous['rating'] : 0,
                ':rating_count' => $previous ? (int) $previous['rating_count'] : 0,
                ':added_at' => $previous ? $previous['added_at'] : gmdate(DATE_ATOM),
            ]);
            respond(['ok' => true]);

        case 'books/delete':
            requireAdmin($pdo);
            $id = (string) ($body['bookId'] ?? '');
            $statement = $pdo->prepare('DELETE FROM books WHERE id = :id');
            $statement->execute([':id' => $id]);
            if ($statement->rowCount() === 0) {
                failRequest('Kitap bulunamadı.', 404);
            }
            respond(['ok' => true]);

        default:
            failRequest('Bilinmeyen API işlemi.', 404);
    }
} catch (Throwable $error) {
    error_log('[BookMind API] ' . $error->getMessage());
    respond(['error' => 'Sunucu isteği tamamlayamadı. Lütfen tekrar dene.'], 500);
}
