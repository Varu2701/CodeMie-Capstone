// Integration tests for GET /api/tasks (AC-001..AC-006, WBS-010/011).
// Uses an isolated in-memory SQLite DB; the developer database file is never touched.
process.env.TASK_DB_PATH = ':memory:';

const test = require('node:test');
const assert = require('node:assert/strict');

const app = require('../src/app');
const db = require('../src/db');

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = 'http://127.0.0.1:' + server.address().port;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

async function get(path) {
  const res = await fetch(baseUrl + path);
  const text = await res.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { res, body };
}

function resetTable() {
  db.prepare('DELETE FROM tasks').run();
  db.prepare("DELETE FROM sqlite_sequence WHERE name = 'tasks'").run();
}

// Deterministic dataset: ids 1..3, fixed timestamps.
function seedSmall() {
  resetTable();
  const insert = db.prepare(
    'INSERT INTO tasks (title, description, status, priority, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  insert.run('Alpha', 'Meet Bob', 'TODO', 'LOW', '2026-01-01 10:00:00', '2026-01-02 10:00:00');
  insert.run('bravo', 'something else', 'IN_PROGRESS', 'MEDIUM', '2026-01-03 10:00:00', '2026-01-03 11:00:00');
  insert.run('Charlie', 'MEET client', 'DONE', 'HIGH', '2026-01-02 10:00:00', '2026-01-04 10:00:00');
}

// 25 tasks (more than 10, per AC-001). Task i has status/priority index i % 3.
function seedMany() {
  resetTable();
  const insert = db.prepare('INSERT INTO tasks (title, description, status, priority) VALUES (?, ?, ?, ?)');
  const statuses = ['TODO', 'IN_PROGRESS', 'DONE'];
  const priorities = ['LOW', 'MEDIUM', 'HIGH'];
  for (let i = 1; i <= 25; i++) {
    insert.run('Task ' + String(i).padStart(2, '0'), 'desc ' + i, statuses[i % 3], priorities[i % 3]);
  }
}

// ---- AC-006 / FR-002: backward compatibility ----

test('AC-006: no params returns a bare array ordered by id DESC', async () => {
  seedSmall();
  const { res, body } = await get('/api/tasks');
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(body));
  assert.deepEqual(body.map((t) => t.id), [3, 2, 1]);
});

test('unknown and empty-q params keep the legacy array response', async () => {
  seedSmall();
  for (const qs of ['?foo=bar', '?q=', '?q=%20%20']) {
    const { res, body } = await get('/api/tasks' + qs);
    assert.equal(res.status, 200, qs);
    assert.ok(Array.isArray(body), qs);
    assert.deepEqual(body.map((t) => t.id), [3, 2, 1], qs);
  }
});

// ---- AC-001 / FR-001: pagination ----

test('AC-001: page=1&pageSize=10 returns items (<=10) and meta', async () => {
  seedMany();
  const { res, body } = await get('/api/tasks?page=1&pageSize=10');
  assert.equal(res.status, 200);
  assert.equal(body.items.length, 10);
  assert.deepEqual(body.meta, { total: 25, page: 1, pageSize: 10, totalPages: 3 });
  assert.deepEqual(body.items.map((t) => t.id), [25, 24, 23, 22, 21, 20, 19, 18, 17, 16]);
});

test('last partial page and out-of-range page', async () => {
  seedMany();
  let r = await get('/api/tasks?page=3&pageSize=10');
  assert.equal(r.body.items.length, 5);
  assert.equal(r.body.meta.totalPages, 3);

  r = await get('/api/tasks?page=9&pageSize=10');
  assert.equal(r.res.status, 200);
  assert.deepEqual(r.body.items, []);
  assert.equal(r.body.meta.total, 25);
  assert.equal(r.body.meta.page, 9);
});

test('empty result set gives totalPages 0', async () => {
  resetTable();
  const { res, body } = await get('/api/tasks?page=1&pageSize=10');
  assert.equal(res.status, 200);
  assert.deepEqual(body, { items: [], meta: { total: 0, page: 1, pageSize: 10, totalPages: 0 } });
});

test('pageSize=100 accepted; pageSize=101 rejected', async () => {
  seedMany();
  let r = await get('/api/tasks?page=1&pageSize=100');
  assert.equal(r.res.status, 200);
  assert.equal(r.body.items.length, 25);

  r = await get('/api/tasks?page=1&pageSize=101');
  assert.equal(r.res.status, 400);
  assert.deepEqual(r.body, { error: 'Invalid pagination' });
});

test('invalid or incomplete pagination returns 400 Invalid pagination', async () => {
  seedSmall();
  const cases = ['page=1', 'pageSize=10', 'page=0&pageSize=10', 'page=1&pageSize=0', 'page=a&pageSize=10', 'page=1.5&pageSize=10', 'page=-1&pageSize=5'];
  for (const qs of cases) {
    const { res, body } = await get('/api/tasks?' + qs);
    assert.equal(res.status, 400, qs);
    assert.deepEqual(body, { error: 'Invalid pagination' }, qs);
  }
});

test('paging through all pages yields every task exactly once (stable with duplicate sort keys)', async () => {
  seedMany();
  const seen = [];
  for (let page = 1; page <= 3; page++) {
    const { body } = await get('/api/tasks?sortBy=status&sortDir=asc&page=' + page + '&pageSize=10');
    seen.push(...body.items.map((t) => t.id));
  }
  assert.equal(seen.length, 25);
  assert.equal(new Set(seen).size, 25);
});

// ---- AC-002 / AC-003: filters ----

test('AC-002: status filter and invalid status', async () => {
  seedSmall();
  let r = await get('/api/tasks?status=TODO');
  assert.equal(r.res.status, 200);
  assert.deepEqual(r.body.items.map((t) => t.status), ['TODO']);
  assert.deepEqual(r.body.meta, { total: 1 });

  r = await get('/api/tasks?status=INVALID');
  assert.equal(r.res.status, 400);
  assert.deepEqual(r.body, { error: 'Invalid status' });
});

test('AC-003: priority filter and invalid priority', async () => {
  seedSmall();
  let r = await get('/api/tasks?priority=HIGH');
  assert.equal(r.res.status, 200);
  assert.deepEqual(r.body.items.map((t) => t.priority), ['HIGH']);

  r = await get('/api/tasks?priority=INVALID');
  assert.equal(r.res.status, 400);
  assert.deepEqual(r.body, { error: 'Invalid priority' });
});

// ---- AC-004: search ----

test('AC-004: q is a case-insensitive substring match on title or description', async () => {
  seedSmall();
  let r = await get('/api/tasks?q=meet');
  assert.equal(r.res.status, 200);
  assert.deepEqual(r.body.items.map((t) => t.title).sort(), ['Alpha', 'Charlie']);

  r = await get('/api/tasks?q=BRAV'); // title match, different casing
  assert.deepEqual(r.body.items.map((t) => t.title), ['bravo']);

  r = await get('/api/tasks?q=%20%20meet%20%20'); // trimmed
  assert.equal(r.body.meta.total, 2);

  r = await get('/api/tasks?q=nomatch');
  assert.deepEqual(r.body, { items: [], meta: { total: 0 } });
});

test('q treats % and _ literally', async () => {
  seedSmall();
  db.prepare("INSERT INTO tasks (title, description) VALUES ('100% done', 'a_b')").run();
  let r = await get('/api/tasks?q=%25'); // "%"
  assert.deepEqual(r.body.items.map((t) => t.title), ['100% done']);
  r = await get('/api/tasks?q=_'); // "_"
  assert.deepEqual(r.body.items.map((t) => t.title), ['100% done']);
});

// ---- AC-005: sorting ----

test('AC-005: sortBy=updated_at&sortDir=asc orders ascending', async () => {
  seedSmall();
  const { res, body } = await get('/api/tasks?sortBy=updated_at&sortDir=asc');
  assert.equal(res.status, 200);
  assert.deepEqual(body.items.map((t) => t.updated_at), [
    '2026-01-02 10:00:00',
    '2026-01-03 11:00:00',
    '2026-01-04 10:00:00'
  ]);
});

test('sorting by each allowlisted column succeeds; sortDir defaults to desc', async () => {
  seedSmall();
  for (const col of ['id', 'created_at', 'updated_at', 'title', 'status', 'priority']) {
    const { res } = await get('/api/tasks?sortBy=' + col);
    assert.equal(res.status, 200, col);
  }
  const { body } = await get('/api/tasks?sortBy=created_at');
  assert.deepEqual(body.items.map((t) => t.created_at), [
    '2026-01-03 10:00:00',
    '2026-01-02 10:00:00',
    '2026-01-01 10:00:00'
  ]);
});

test('sortDir alone sorts by id in that direction', async () => {
  seedSmall();
  const { body } = await get('/api/tasks?sortDir=asc');
  assert.deepEqual(body.items.map((t) => t.id), [1, 2, 3]);
});

test('AC-005: unsupported sortBy returns 400; invalid sortDir returns 400', async () => {
  seedSmall();
  let r = await get('/api/tasks?sortBy=unsupported');
  assert.equal(r.res.status, 400);
  assert.deepEqual(r.body, { error: 'Invalid sortBy' });

  r = await get('/api/tasks?sortBy=id&sortDir=sideways');
  assert.equal(r.res.status, 400);
  assert.deepEqual(r.body, { error: 'Invalid sortDir' });
});

// ---- FR-007: combined ----

test('FR-007: filters + search + sort + pagination combine; meta.total reflects the filtered set', async () => {
  seedMany();
  // TODO tasks are i = 3,6,...,24 -> 8 tasks (titles Task 03, 06, 09, 12, 15, 18, 21, 24)
  const { res, body } = await get('/api/tasks?status=TODO&q=task&sortBy=title&sortDir=asc&page=2&pageSize=3');
  assert.equal(res.status, 200);
  assert.equal(body.meta.total, 8);
  assert.equal(body.meta.totalPages, 3);
  assert.deepEqual(body.items.map((t) => t.title), ['Task 12', 'Task 15', 'Task 18']);
  assert.ok(body.items.every((t) => t.status === 'TODO'));
});

test('status and priority filters combine with AND', async () => {
  seedSmall();
  let r = await get('/api/tasks?status=DONE&priority=HIGH');
  assert.equal(r.body.meta.total, 1);
  r = await get('/api/tasks?status=DONE&priority=LOW');
  assert.equal(r.body.meta.total, 0);
});

// ---- WBS-011: injection / negative tests ----

test('SQL injection via sortBy/sortDir is rejected and the table is intact', async () => {
  seedSmall();
  const attacks = [
    '/api/tasks?sortBy=id;DROP%20TABLE%20tasks',
    '/api/tasks?sortBy=id%20DESC;DROP%20TABLE%20tasks--',
    '/api/tasks?sortBy=(SELECT%201)',
    '/api/tasks?sortBy=id&sortDir=asc;DROP%20TABLE%20tasks',
    '/api/tasks?sortBy=id&sortDir=asc,title'
  ];
  for (const url of attacks) {
    const { res, body } = await get(url);
    assert.equal(res.status, 400, url);
    assert.ok(body.error === 'Invalid sortBy' || body.error === 'Invalid sortDir', url);
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n, 3);
});

test('SQL injection via q is treated as literal text', async () => {
  seedSmall();
  const attacks = [
    '%27%3B%20DROP%20TABLE%20tasks%3B--',
    '%27%20OR%20%271%27%3D%271',
    '%27%20OR%201%3D1--'
  ];
  for (const q of attacks) {
    const { res, body } = await get('/api/tasks?q=' + q);
    assert.equal(res.status, 200, q);
    assert.deepEqual(body, { items: [], meta: { total: 0 } }, q);
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n, 3);
});

test('repeated (array) query params are rejected deterministically', async () => {
  seedSmall();
  let r = await get('/api/tasks?status=TODO&status=DONE');
  assert.deepEqual(r.body, { error: 'Invalid status' });
  r = await get('/api/tasks?q=a&q=b');
  assert.equal(r.res.status, 400);
  assert.deepEqual(r.body, { error: 'Invalid q' });
});

// ---- Regression: other endpoints unaffected ----

test('GET /api/tasks/:id and POST still work', async () => {
  seedSmall();
  const one = await get('/api/tasks/1');
  assert.equal(one.res.status, 200);
  assert.equal(one.body.title, 'Alpha');

  const created = await fetch(baseUrl + '/api/tasks', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'New' })
  });
  assert.equal(created.status, 201);
  const list = await get('/api/tasks');
  assert.equal(list.body[0].title, 'New');
});
