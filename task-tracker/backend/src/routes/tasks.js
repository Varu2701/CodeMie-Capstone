const express = require('express');
const db = require('../db');

const router = express.Router();

const STATUSES = ['TODO', 'IN_PROGRESS', 'DONE'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];
const MAX_PAGE_SIZE = 100;

const SORT_COLUMNS = {
  id: 'id',
  created_at: 'created_at',
  updated_at: 'updated_at',
  priority: 'priority',
  status: 'status',
};

function parseOptionalInt(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  if (!Number.isInteger(n)) return null;
  return n;
}

// List all tasks (supports optional filtering/search/sort/pagination)
router.get('/', (req, res) => {
  const { status, priority, q, sortBy, sortDir, page, pageSize } = req.query || {};

  // Validate filters
  if (status !== undefined && !STATUSES.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Expected one of: ${STATUSES.join(', ')}` });
  }
  if (priority !== undefined && !PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: `Invalid priority. Expected one of: ${PRIORITIES.join(', ')}` });
  }

  // Validate pagination presence
  const hasPage = page !== undefined;
  const hasPageSize = pageSize !== undefined;
  if (hasPage !== hasPageSize) {
    return res.status(400).json({ error: 'Pagination requires both page and pageSize query params' });
  }

  const pageInt = parseOptionalInt(page);
  const pageSizeInt = parseOptionalInt(pageSize);

  if (hasPage) {
    if (pageInt === null || pageInt < 1) {
      return res.status(400).json({ error: 'Invalid page. Expected an integer >= 1' });
    }
    if (pageSizeInt === null || pageSizeInt < 1 || pageSizeInt > MAX_PAGE_SIZE) {
      return res
        .status(400)
        .json({ error: `Invalid pageSize. Expected an integer between 1 and ${MAX_PAGE_SIZE}` });
    }
  }

  // Validate sorting
  if (sortBy !== undefined && !Object.prototype.hasOwnProperty.call(SORT_COLUMNS, sortBy)) {
    return res.status(400).json({
      error: `Invalid sortBy. Expected one of: ${Object.keys(SORT_COLUMNS).join(', ')}`,
    });
  }

  let dir = undefined;
  if (sortBy !== undefined) {
    dir = (sortDir ?? 'desc').toString().trim().toLowerCase();
    if (!['asc', 'desc'].includes(dir)) {
      return res.status(400).json({ error: 'Invalid sortDir. Expected asc or desc' });
    }
  } else if (sortDir !== undefined) {
    // sortDir without sortBy doesn't make sense; treat as invalid to keep API strict/clear
    return res.status(400).json({ error: 'sortDir provided without sortBy' });
  }

  const where = [];
  const params = [];

  if (status !== undefined) {
    where.push('status = ?');
    params.push(status);
  }
  if (priority !== undefined) {
    where.push('priority = ?');
    params.push(priority);
  }

  const qTrimmed = q !== undefined ? String(q).trim() : '';
  if (q !== undefined && qTrimmed) {
    where.push('(LOWER(title) LIKE ? OR LOWER(description) LIKE ?)');
    const pattern = `%${qTrimmed.toLowerCase()}%`;
    params.push(pattern, pattern);
  }

  const whereSql = where.length ? ` WHERE ${where.join(' AND ')}` : '';

  // Preserve existing behavior when no query params at all
  const hasAnyQueryParam = Object.keys(req.query || {}).length > 0;
  if (!hasAnyQueryParam) {
    const rows = db.prepare('SELECT * FROM tasks ORDER BY id DESC').all();
    return res.json(rows);
  }

  const orderBySql =
    sortBy !== undefined ? ` ORDER BY ${SORT_COLUMNS[sortBy]} ${dir.toUpperCase()}` : ' ORDER BY id DESC';

  if (!hasPage) {
    const sql = `SELECT * FROM tasks${whereSql}${orderBySql}`;
    const rows = db.prepare(sql).all(...params);
    return res.json(rows);
  }

  // Pagination active: return envelope
  const totalSql = `SELECT COUNT(*) AS total FROM tasks${whereSql}`;
  const total = db.prepare(totalSql).get(...params).total;

  const offset = (pageInt - 1) * pageSizeInt;
  const itemsSql = `SELECT * FROM tasks${whereSql}${orderBySql} LIMIT ? OFFSET ?`;
  const items = db.prepare(itemsSql).all(...params, pageSizeInt, offset);

  const totalPages = total === 0 ? 0 : Math.ceil(total / pageSizeInt);

  return res.json({
    items,
    meta: {
      total,
      page: pageInt,
      pageSize: pageSizeInt,
      totalPages,
    },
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
