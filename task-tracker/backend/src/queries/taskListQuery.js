// Query parsing/validation and SQL construction for GET /api/tasks.
//
// WBS-001 column map (schema: db/schema.sql). Only these columns may appear in ORDER BY.
// User input is never interpolated into SQL; sortBy is translated through this map.

const STATUSES = ['TODO', 'IN_PROGRESS', 'DONE'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];

const SORT_COLUMNS = Object.freeze({
  id: 'id',
  created_at: 'created_at',
  updated_at: 'updated_at',
  title: 'title',
  status: 'status',
  priority: 'priority'
});

const SORT_DIRECTIONS = ['asc', 'desc'];
const MAX_PAGE_SIZE = 100; // BR-004

const SUPPORTED_PARAMS = ['status', 'priority', 'q', 'sortBy', 'sortDir', 'page', 'pageSize'];

const ERRORS = Object.freeze({
  status: 'Invalid status',
  priority: 'Invalid priority',
  q: 'Invalid q',
  sortBy: 'Invalid sortBy',
  sortDir: 'Invalid sortDir',
  pagination: 'Invalid pagination'
});

const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

// Strict positive integer parsing: digits only (rejects '', '1.5', '1e1', ' 2', '-1', '0x10').
function parsePositiveInt(value) {
  if (typeof value !== 'string' || !/^[0-9]+$/.test(value)) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}

/**
 * Parse and validate the query string of GET /api/tasks.
 *
 * Returns either:
 *   { error: '<stable message>' }                       -> caller responds HTTP 400
 *   { enhanced: false }                                 -> no supported params: legacy array response
 *   { enhanced: true, filters, sort, pagination|null }  -> enhanced `{ items, meta }` response
 *
 * An empty/whitespace-only `q` is treated as absent (FRD 1.4); unknown params are ignored.
 */
function parseListQuery(query) {
  const src = query || {};

  if (has(src, 'q') && typeof src.q !== 'string') return { error: ERRORS.q };
  const search = has(src, 'q') ? src.q.trim() : '';

  const supplied = SUPPORTED_PARAMS.filter((name) => {
    if (!has(src, name)) return false;
    return name === 'q' ? search !== '' : true;
  });
  if (supplied.length === 0) return { enhanced: false };

  const filters = { status: null, priority: null, search: null };

  if (has(src, 'status')) {
    if (typeof src.status !== 'string' || !STATUSES.includes(src.status)) {
      return { error: ERRORS.status };
    }
    filters.status = src.status;
  }

  if (has(src, 'priority')) {
    if (typeof src.priority !== 'string' || !PRIORITIES.includes(src.priority)) {
      return { error: ERRORS.priority };
    }
    filters.priority = src.priority;
  }

  if (search !== '') filters.search = search;

  const sort = { column: SORT_COLUMNS.id, direction: 'DESC' };

  if (has(src, 'sortBy')) {
    if (typeof src.sortBy !== 'string' || !has(SORT_COLUMNS, src.sortBy)) {
      return { error: ERRORS.sortBy };
    }
    sort.column = SORT_COLUMNS[src.sortBy];
  }

  if (has(src, 'sortDir')) {
    if (typeof src.sortDir !== 'string' || !SORT_DIRECTIONS.includes(src.sortDir)) {
      return { error: ERRORS.sortDir };
    }
    sort.direction = src.sortDir.toUpperCase();
  }

  // Pagination requires both params (API Spec / FRD OD-2).
  let pagination = null;
  const hasPage = has(src, 'page');
  const hasPageSize = has(src, 'pageSize');
  if (hasPage || hasPageSize) {
    if (!hasPage || !hasPageSize) return { error: ERRORS.pagination };
    const page = parsePositiveInt(src.page);
    const pageSize = parsePositiveInt(src.pageSize);
    if (page === null || pageSize === null || pageSize > MAX_PAGE_SIZE) {
      return { error: ERRORS.pagination };
    }
    pagination = { page, pageSize };
  }

  return { enhanced: true, filters, sort, pagination };
}

// Escape LIKE wildcards (and the escape char itself) so user text is matched literally.
function escapeLike(text) {
  return text.replace(/[!%_]/g, (ch) => `!${ch}`);
}

/**
 * Build parameterized SQL from a parsed (valid) enhanced query.
 * Column/direction come only from the allowlist; every user value is a bound parameter.
 */
function buildListSql({ filters, sort, pagination }) {
  const clauses = [];
  const params = [];

  if (filters.status !== null) {
    clauses.push('status = ?');
    params.push(filters.status);
  }
  if (filters.priority !== null) {
    clauses.push('priority = ?');
    params.push(filters.priority);
  }
  if (filters.search !== null) {
    const like = `%${escapeLike(filters.search)}%`;
    clauses.push(
      "(LOWER(title) LIKE LOWER(?) ESCAPE '!' OR LOWER(COALESCE(description, '')) LIKE LOWER(?) ESCAPE '!')"
    );
    params.push(like, like);
  }

  const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  // `id DESC` tie-breaker keeps page boundaries stable when the sort column has duplicates.
  const orderSql =
    sort.column === 'id'
      ? `ORDER BY id ${sort.direction}`
      : `ORDER BY ${sort.column} ${sort.direction}, id DESC`;

  const result = {
    whereParams: params,
    countSql: `SELECT COUNT(*) AS total FROM tasks ${whereSql}`.trim(),
    listSql: `SELECT * FROM tasks ${whereSql} ${orderSql}`.replace(/\s+/g, ' ').trim(),
    pageParams: null
  };

  if (pagination) {
    result.listSql += ' LIMIT ? OFFSET ?';
    result.pageParams = [pagination.pageSize, (pagination.page - 1) * pagination.pageSize];
  }

  return result;
}

module.exports = {
  STATUSES,
  PRIORITIES,
  SORT_COLUMNS,
  MAX_PAGE_SIZE,
  SUPPORTED_PARAMS,
  ERRORS,
  parseListQuery,
  buildListSql,
  escapeLike
};
