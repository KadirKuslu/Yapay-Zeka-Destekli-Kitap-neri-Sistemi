# BookMind AI

PHP 8.4+ backend, SQLite SQL database, and a vanilla HTML/CSS/JavaScript frontend.

## Run locally

1. Install PHP 8.4 or newer.
2. Double-click `start-server.bat` (or run it from a terminal). It starts the PHP development server at `http://127.0.0.1:8080/`.
3. On first start, the app creates `data/bookmind.sqlite` and seeds the 41 books from `data/books.json`.

The launcher enables PHP's `pdo_sqlite`, `sqlite3`, and `mbstring` extensions from the PHP installation. No Composer packages, frontend build tools, or separate database server are required.

## Demo accounts

- Administrator username: `admin`
- Administrator password: `Admin123!`
- Regular user username: `testuser`
- Regular user password: `Test123!`

Both accounts are created automatically. You can sign in with either username or email; the admin account also accepts `admin@bookmind.ai`, and the regular account accepts `testuser@gmail.com`. Admin sign-ins open the admin panel; regular sign-ins open the home page. Registration accepts an optional username and derives one from the email address when left blank. Do not expose this development server to the public internet or reuse its demo credentials in production.

## Backend notes

- `api.php` provides JSON endpoints for sessions, registration/login, book collections, ratings/reviews, notifications, profile updates, and administrator actions.
- `database/schema.sql` defines users, books, collections, reviews, and notifications.
- Passwords are stored with PHP `password_hash`; authentication uses PHP sessions and CSRF tokens.
- SQLite is a SQL database. The database file is local and excluded from version control.
- Book recommendations use content-based category/tag similarity with rating, favorites, and reading history. No LLM or external AI API is used.
