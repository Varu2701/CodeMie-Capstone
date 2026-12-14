-- Task Tracker schema (SQLite)
CREATE TABLE IF NOT EXISTS tasks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL,
  description TEXT    DEFAULT '',
  status      TEXT    NOT NULL DEFAULT 'TODO',   -- TODO | IN_PROGRESS | DONE
  priority    TEXT    NOT NULL DEFAULT 'MEDIUM', -- LOW | MEDIUM | HIGH
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
