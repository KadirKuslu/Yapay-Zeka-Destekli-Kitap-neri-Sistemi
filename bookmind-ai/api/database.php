<?php
declare(strict_types=1);

function database(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) {
        throw new RuntimeException('PHP PDO SQLite extension is required. Start the project with start-server.bat.');
    }

    $root = dirname(__DIR__);
    $databasePath = $root . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'bookmind.sqlite';
    $pdo = new PDO('sqlite:' . $databasePath, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $pdo->exec('PRAGMA foreign_keys = ON');
    $pdo->exec('PRAGMA busy_timeout = 5000');

    $schema = file_get_contents($root . DIRECTORY_SEPARATOR . 'database' . DIRECTORY_SEPARATOR . 'schema.sql');
    if ($schema === false) {
        throw new RuntimeException('Unable to read database schema.');
    }
    $pdo->exec($schema);
    migrateUserAccounts($pdo);
    seedDatabase($pdo, $root . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'books.json');

    return $pdo;
}

function migrateUserAccounts(PDO $pdo): void
{
    $columns = $pdo->query('PRAGMA table_info(users)')->fetchAll();
    $hasUsername = false;
    foreach ($columns as $column) {
        if ($column['name'] === 'username') {
            $hasUsername = true;
            break;
        }
    }
    if (!$hasUsername) {
        $pdo->exec('ALTER TABLE users ADD COLUMN username TEXT COLLATE NOCASE');
    }
    $pdo->exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username COLLATE NOCASE)');
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS app_migrations (
            id TEXT PRIMARY KEY,
            applied_at TEXT NOT NULL
        )'
    );

    $migrationId = 'seed_username_login_accounts_v1';
    $migration = $pdo->prepare('SELECT 1 FROM app_migrations WHERE id = :id');
    $migration->execute([':id' => $migrationId]);
    if ($migration->fetchColumn()) {
        return;
    }

    $pdo->beginTransaction();
    try {
        $users = $pdo->query('SELECT id, email FROM users WHERE username IS NULL OR username = ""')->fetchAll();
        $updateUsername = $pdo->prepare('UPDATE users SET username = :username WHERE id = :id');
        foreach ($users as $user) {
            $updateUsername->execute([
                ':username' => availableUsername($pdo, $user['email'], $user['id']),
                ':id' => $user['id'],
            ]);
        }

        seedDemoAccount($pdo, [
            'id' => 'demo-admin',
            'name' => 'BookMind Admin',
            'username' => 'admin',
            'email' => 'admin@bookmind.ai',
            'password' => 'Admin123!',
            'role' => 'admin',
        ]);
        seedDemoAccount($pdo, [
            'id' => 'demo-testuser',
            'name' => 'Test User',
            'username' => 'testuser',
            'email' => 'testuser@gmail.com',
            'password' => 'Test123!',
            'role' => 'user',
        ]);

        $markMigration = $pdo->prepare('INSERT INTO app_migrations (id, applied_at) VALUES (:id, :applied_at)');
        $markMigration->execute([':id' => $migrationId, ':applied_at' => gmdate(DATE_ATOM)]);
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }
}

function availableUsername(PDO $pdo, string $email, ?string $excludeUserId = null): string
{
    $localPart = strstr($email, '@', true);
    $base = strtolower((string) preg_replace('/[^a-z0-9._-]/i', '', $localPart === false ? '' : $localPart));
    $base = trim(substr($base, 0, 24), '._-');
    if ($base === '') {
        $base = 'reader';
    }

    $statement = $pdo->prepare(
        'SELECT 1 FROM users WHERE username = :username COLLATE NOCASE AND (:exclude_id IS NULL OR id != :exclude_id)'
    );
    for ($suffix = 1; $suffix < 100000; $suffix++) {
        $username = $base . ($suffix === 1 ? '' : (string) $suffix);
        $statement->execute([':username' => $username, ':exclude_id' => $excludeUserId]);
        if (!$statement->fetchColumn()) {
            return $username;
        }
    }

    throw new RuntimeException('Unable to generate a unique username.');
}

function seedDemoAccount(PDO $pdo, array $account): void
{
    $find = $pdo->prepare(
        'SELECT id FROM users WHERE id = :id OR username = :username COLLATE NOCASE OR email = :email COLLATE NOCASE LIMIT 1'
    );
    $find->execute([
        ':id' => $account['id'],
        ':username' => $account['username'],
        ':email' => $account['email'],
    ]);
    $existingId = $find->fetchColumn();
    if ($existingId !== false) {
        $update = $pdo->prepare(
            'UPDATE users SET name = :name, username = :username, email = :email,
             password_hash = :password_hash, role = :role WHERE id = :id'
        );
        $update->execute([
            ':name' => $account['name'],
            ':username' => $account['username'],
            ':email' => $account['email'],
            ':password_hash' => password_hash($account['password'], PASSWORD_DEFAULT),
            ':role' => $account['role'],
            ':id' => $existingId,
        ]);
        return;
    }

    $insert = $pdo->prepare(
        'INSERT INTO users (id, name, username, email, password_hash, role, goal, created_at)
         VALUES (:id, :name, :username, :email, :password_hash, :role, 12, :created_at)'
    );
    $insert->execute([
        ':id' => $account['id'],
        ':name' => $account['name'],
        ':username' => $account['username'],
        ':email' => $account['email'],
        ':password_hash' => password_hash($account['password'], PASSWORD_DEFAULT),
        ':role' => $account['role'],
        ':created_at' => gmdate(DATE_ATOM),
    ]);
}

function seedDatabase(PDO $pdo, string $seedPath): void
{
    $bookCount = (int) $pdo->query('SELECT COUNT(*) FROM books')->fetchColumn();
    if ($bookCount === 0) {
        $seedContent = file_get_contents($seedPath);
        $books = $seedContent === false ? null : json_decode($seedContent, true);
        if (!is_array($books) || count($books) < 40) {
            throw new RuntimeException('Book seed data is missing or incomplete.');
        }

        $insert = $pdo->prepare(
            'INSERT INTO books (id, title, author, description, year, category, tags, cover, isbn, rating, rating_count, custom, added_at)
             VALUES (:id, :title, :author, :description, :year, :category, :tags, :cover, :isbn, :rating, :rating_count, 0, :added_at)'
        );
        $pdo->beginTransaction();
        try {
            foreach ($books as $book) {
                $insert->execute([
                    ':id' => $book['id'],
                    ':title' => $book['title'],
                    ':author' => $book['author'],
                    ':description' => $book['description'],
                    ':year' => (int) $book['year'],
                    ':category' => $book['category'],
                    ':tags' => json_encode($book['tags'], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
                    ':cover' => $book['cover'],
                    ':isbn' => $book['isbn'],
                    ':rating' => (float) $book['rating'],
                    ':rating_count' => (int) $book['ratingCount'],
                    ':added_at' => $book['addedAt'],
                ]);
            }
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
    }

}
