const express = require('express');
const db = require('../db');
const { STATUSES, PRIORITIES, parseListQuery, buildListSql } = require('../queries/taskListQuery');

const router = express.Router();

// List tasks (supports filtering, search, sorting and pagination - see README)
router.get('/', (req, res) => {
  const parsed = parseListQuery(req.query);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  // Backward-compatible default behavior (no supported query params): bare array, id DESC
  if (!parsed.enhanced) {
    const rows = db.prepare('SELECT * FROM tasks ORDER BY id DESC').all();
    return res.json(rows);
  }

  const { countSql, listSql, whereParams, pageParams } = buildListSql(parsed);
  const total = db.prepare(countSql).get(...whereParams).total;
  const items = db.prepare(listSql).all(...whereParams, ...(pageParams || []));

  if (!parsed.pagination) {
    return res.json({ items, meta: { total } });
  }

  const { page, pageSize } = parsed.pagination;
  return res.json({
    items,
    meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) }
  });
});

// Get one task
router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Task not found' });
  res.json(row);
});

// Create task
router.post('/', (req, res) => {
  const { title, description = '', status = 'TODO', priority = 'MEDIUM' } = req.body || {};
  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: 'Title is required' });
  }
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  if (!PRIORITIES.includes(priority)) return res.status(400).json({ error: 'Invalid priority' });

  const info = db
    .prepare('INSERT INTO tasks (title, description, status, priority) VALUES (?, ?, ?, ?)')
    .run(String(title).trim(), description, status, priority);
  const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(row);
});

// Update task
router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Task not found' });

  const title = req.body.title ?? existing.title;
  const description = req.body.description ?? existing.description;
  const status = req.body.status ?? existing.status;
  const priority = req.body.priority ?? existing.priority;

  if (!String(title).trim()) return res.status(400).json({ error: 'Title is required' });
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  if (!PRIORITIES.includes(priority)) return res.status(400).json({ error: 'Invalid priority' });

  db.prepare(
    "UPDATE tasks SET title = ?, description = ?, status = ?, priority = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(String(title).trim(), description, status, priority, req.params.id);

  res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id));
});

// Delete task
router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Task not found' });
  res.status(204).end();
});

module.exports = router;
