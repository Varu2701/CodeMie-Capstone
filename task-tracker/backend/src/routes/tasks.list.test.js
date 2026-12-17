/* eslint-disable no-console */

const assert = require('node:assert/strict');
const test = require('node:test');

const express = require('express');

// NOTE: this test file is intentionally lightweight and uses node:test only.
// It imports the real router, but stubs the db module used by routes/tasks.js.

function makeMockDb({ rows = [], count = null } = {}) {
  return {
    prepare(sql) {
      return {
        sql,
        all: (...params) => {
          // For default behavior and non-paginated queries, just return provided rows.
          // For paginated query, the route calls .all with ...params, pageSize, offset.
          return rows;
        },
        get: (...params) => {
          if (/COUNT\(\*\)/i.test(sql)) {
            return { total: count ?? rows.length };
          }
          // Used by other endpoints; not relevant here.
          return null;
        },
        run: () => {
          throw new Error('run() not implemented in mock');
        },
      };
    },
  };
}

function loadRouterWithDb(mockDb) {
  const path = require('node:path');

  const dbPath = path.resolve(__dirname, '../db.js');
  // Ensure we reload the route module with our stubbed db.
  delete require.cache[dbPath];
  require.cache[dbPath] = {
    id: dbPath,
    filename: dbPath,
    loaded: true,
    exports: mockDb,
  };

  const routerPath = path.resolve(__dirname, './tasks.js');
  delete require.cache[routerPath];
  // eslint-disable-next-line global-require
  return require(routerPath);
}

async function fetchJson(app, url) {
  const server = app.listen(0);
  const { port } = server.address();
  try {
    const res = await fetch(`http://127.0.0.1:${port}${url}`);
    const body = await res.json();
    return { status: res.status, body };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function makeApp(router) {
  const app = express();
  app.use('/api/tasks', router);
  return app;
}

test('GET /api/tasks with no query params returns array (backward compatible)', async () => {
  const router = loadRouterWithDb(makeMockDb({ rows: [{ id: 2 }, { id: 1 }] }));
  const app = makeApp(router);

  const { status, body } = await fetchJson(app, '/api/tasks');
  assert.equal(status, 200);
  assert.ok(Array.isArray(body));
});

test('GET /api/tasks?page=1&pageSize=10 returns envelope with meta', async () => {
  const router = loadRouterWithDb(makeMockDb({ rows: [{ id: 1 }], count: 37 }));
  const app = makeApp(router);

  const { status, body } = await fetchJson(app, '/api/tasks?page=1&pageSize=10');
  assert.equal(status, 200);
  assert.ok(body && typeof body === 'object');
  assert.ok(Array.isArray(body.items));
  assert.equal(body.meta.total, 37);
  assert.equal(body.meta.page, 1);
  assert.equal(body.meta.pageSize, 10);
});

test('GET /api/tasks?status=INVALID returns 400', async () => {
  const router = loadRouterWithDb(makeMockDb({ rows: [] }));
  const app = makeApp(router);

  const { status, body } = await fetchJson(app, '/api/tasks?status=INVALID');
  assert.equal(status, 400);
  assert.ok(body.error);
});

test('GET /api/tasks?priority=INVALID returns 400', async () => {
  const router = loadRouterWithDb(makeMockDb({ rows: [] }));
  const app = makeApp(router);

  const { status, body } = await fetchJson(app, '/api/tasks?priority=INVALID');
  assert.equal(status, 400);
  assert.ok(body.error);
});

test('GET /api/tasks?sortBy=unsupported returns 400', async () => {
  const router = loadRouterWithDb(makeMockDb({ rows: [] }));
  const app = makeApp(router);

  const { status, body } = await fetchJson(app, '/api/tasks?sortBy=unsupported');
  assert.equal(status, 400);
  assert.ok(body.error);
});

test('GET /api/tasks?page=1 (missing pageSize) returns 400', async () => {
  const router = loadRouterWithDb(makeMockDb({ rows: [] }));
  const app = makeApp(router);

  const { status, body } = await fetchJson(app, '/api/tasks?page=1');
  assert.equal(status, 400);
  assert.ok(body.error);
});
