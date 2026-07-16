import Database from "better-sqlite3";

export function createDb(path: string = ":memory:") {
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      passwordHash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS failed_login_attempts (
      email TEXT NOT NULL,
      attemptedAt INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS failed_login_attempts_email_attempted_at
      ON failed_login_attempts(email, attemptedAt);
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      dueDate TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (userId) REFERENCES users(id)
    );
  `);
  return db;
}

export type Db = ReturnType<typeof createDb>;
