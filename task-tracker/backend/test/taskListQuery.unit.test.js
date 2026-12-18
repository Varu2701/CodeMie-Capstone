const test = require('node:test');
const assert = require('node:assert/strict');

const { parseListQuery, buildListSql, escapeLike, ERRORS } = require('../src/queries/taskListQuery');

// ---- Mode detection (FR-002 / WBS-006) ----

test('no query params -> legacy (non-enhanced) mode', () => {
  assert.deepEqual(parseListQuery({}), { enhanced: false });
  assert.deepEqual(parseListQuery(undefined), { enhanced: false });
});

test('unknown params and empty q are ignored (legacy mode)', () => {
  assert.deepEqual(parseListQuery({ foo: 'bar' }), { enhanced: false });
  assert.deepEqual(parseListQuery({ q: '' }), { enhanced: false });
  assert.deepEqual(parseListQuery({ q: '   ' }), { enhanced: false });
});

test('any supported param -> enhanced mode', () => {
  for (const query of [
    { status: 'TODO' },
    { priority: 'LOW' },
    { q: 'x' },
    { sortBy: 'id' },
    { sortDir: 'asc' },
    { page: '1', pageSize: '5' }
  ]) {
    assert.equal(parseListQuery(query).enhanced, true, JSON.stringify(query));
  }
});

// ---- Enum validation (FR-003/004/008/009) ----

test('valid status/priority values are accepted', () => {
  for (const status of ['TODO', 'IN_PROGRESS', 'DONE']) {
    assert.equal(parseListQuery({ status }).filters.status, status);
  }
  for (const priority of ['LOW', 'MEDIUM', 'HIGH']) {
    assert.equal(parseListQuery({ priority }).filters.priority, priority);
  }
});

test('invalid status/priority values are rejected with stable messages', () => {
  for (const status of ['INVALID', 'todo', '', ' TODO', ['TODO', 'DONE']]) {
    assert.deepEqual(parseListQuery({ status }), { error: 'Invalid status' });
  }
  for (const priority of ['INVALID', 'high', '', ['LOW', 'HIGH']]) {
    assert.deepEqual(parseListQuery({ priority }), { error: 'Invalid priority' });
  }
});

// ---- q handling (FR-005) ----

test('q is trimmed; non-string q is rejected', () => {
  assert.equal(parseListQuery({ q: '  Meet  ' }).filters.search, 'Meet');
  assert.deepEqual(parseListQuery({ q: ['a', 'b'] }), { error: 'Invalid q' });
});

// ---- Sorting (FR-006/010/011) ----

test('default sort is id DESC', () => {
  assert.deepEqual(parseListQuery({ status: 'TODO' }).sort, { column: 'id', direction: 'DESC' });
});

test('every allowlisted sortBy maps to its column', () => {
  for (const col of ['id', 'created_at', 'updated_at', 'title', 'status', 'priority']) {
    assert.equal(parseListQuery({ sortBy: col }).sort.column, col);
  }
});

test('sortDir asc/desc accepted; defaults to DESC when only sortBy given', () => {
  assert.equal(parseListQuery({ sortBy: 'title', sortDir: 'asc' }).sort.direction, 'ASC');
  assert.equal(parseListQuery({ sortBy: 'title', sortDir: 'desc' }).sort.direction, 'DESC');
  assert.equal(parseListQuery({ sortBy: 'title' }).sort.direction, 'DESC');
});

test('invalid sortBy values are rejected (incl. prototype keys and injection attempts)', () => {
  for (const sortBy of [
    'bad',
    '',
    'ID',
    'description',
    '__proto__',
    'constructor',
    'toString',
    'id;DROP TABLE tasks',
    'id DESC; DROP TABLE tasks--',
    ['id', 'title']
  ]) {
    assert.deepEqual(parseListQuery({ sortBy }), { error: 'Invalid sortBy' }, String(sortBy));
  }
});

test('invalid sortDir values are rejected (incl. injection attempts)', () => {
  for (const sortDir of ['up', '', 'ASC', 'desc; DROP TABLE tasks', 'asc,id', ['asc']]) {
    assert.deepEqual(parseListQuery({ sortDir }), { error: 'Invalid sortDir' }, String(sortDir));
  }
});

// ---- Pagination (FR-001/012, BR-004) ----

test('valid pagination is parsed to integers', () => {
  assert.deepEqual(parseListQuery({ page: '2', pageSize: '25' }).pagination, { page: 2, pageSize: 25 });
  assert.deepEqual(parseListQuery({ page: '1', pageSize: '100' }).pagination, { page: 1, pageSize: 100 });
});

test('no pagination object when page/pageSize absent', () => {
  assert.equal(parseListQuery({ status: 'DONE' }).pagination, null);
});

test('invalid pagination is rejected with a single stable message', () => {
  const cases = [
    { page: '1' }, // missing pageSize
    { pageSize: '10' }, // missing page
    { page: '0', pageSize: '10' },
    { page: '-1', pageSize: '10' },
    { page: '1', pageSize: '0' },
    { page: '1', pageSize: '101' }, // above BR-004 cap
    { page: 'abc', pageSize: '10' },
    { page: '1.5', pageSize: '10' },
    { page: '1', pageSize: '1e1' },
    { page: '', pageSize: '10' },
    { page: ' 1', pageSize: '10' },
    { page: ['1', '2'], pageSize: '10' },
    { page: '99999999999999999999', pageSize: '10' }
  ];
  for (const query of cases) {
    assert.deepEqual(parseListQuery(query), { error: ERRORS.pagination }, JSON.stringify(query));
  }
});

// ---- Validation order is deterministic ----

test('first failing validation wins in a fixed order (status, priority, sortBy, sortDir, pagination)', () => {
  const all = { status: 'x', priority: 'x', sortBy: 'x', sortDir: 'x', page: 'x', pageSize: 'x' };
  assert.equal(parseListQuery(all).error, 'Invalid status');
  delete all.status;
  assert.equal(parseListQuery(all).error, 'Invalid priority');
  delete all.priority;
  assert.equal(parseListQuery(all).error, 'Invalid sortBy');
  delete all.sortBy;
  assert.equal(parseListQuery(all).error, 'Invalid sortDir');
  delete all.sortDir;
  assert.equal(parseListQuery(all).error, 'Invalid pagination');
});

// ---- SQL building (FR-007, NFR-002) ----

test('buildListSql with no filters uses default order and no params', () => {
  const sql = buildListSql(parseListQuery({ sortDir: 'desc' }));
  assert.equal(sql.listSql, 'SELECT * FROM tasks ORDER BY id DESC');
  assert.equal(sql.countSql, 'SELECT COUNT(*) AS total FROM tasks');
  assert.deepEqual(sql.whereParams, []);
  assert.equal(sql.pageParams, null);
});

test('escapeLike escapes %, _ and the escape character', () => {
  assert.equal(escapeLike('50%_off!'), '50!%!_off!!');
});

test('buildListSql binds all user values as parameters', () => {
  const evil = 'x' + String.fromCharCode(39) + '; DROP TABLE tasks;--';
  const query = { status: 'TODO', priority: 'HIGH', q: evil, sortBy: 'title', sortDir: 'asc', page: '3', pageSize: '20' };
  const sql = buildListSql(parseListQuery(query));
  assert.ok(!sql.listSql.includes('DROP'));
  assert.ok(!sql.listSql.includes('TODO'));
  assert.ok(!sql.listSql.includes('HIGH'));
  assert.ok(sql.listSql.includes('WHERE status = ? AND priority = ? AND (LOWER(title) LIKE LOWER(?)'));
  assert.ok(sql.listSql.endsWith('ORDER BY title ASC, id DESC LIMIT ? OFFSET ?'));
  assert.deepEqual(sql.whereParams.slice(0, 2), ['TODO', 'HIGH']);
  assert.equal(sql.whereParams[2], '%' + evil + '%');
  assert.equal(sql.whereParams[3], '%' + evil + '%');
  assert.deepEqual(sql.pageParams, [20, 40]);
  assert.equal(sql.countSql.includes('LIMIT'), false);
});
