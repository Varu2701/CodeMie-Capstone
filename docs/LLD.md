# Codemie-Capstone — LLD v1.0

**Project:** Codemie-Capstone (Task Tracker)  
**Scope:** GAP-001 — Server-side filtering/search/sorting and pagination for task listing  
**Jira (read-only reference):** **EPMCDMETST-80477**  
**Baselines (read-only):** Approved Requirements v1.0 and Implementation Plan v1.0  
**Repo (read-only reference):** https://github.com/Varu2701/CodeMie-Capstone (branch `main`)

## 4.1 Target File(s)

- `task-tracker/backend/src/routes/tasks.js` (primary)
- Existing DB helper under `task-tracker/backend/src/db` (read-only reference)

## 4.2 Constants (align to existing enums)

```js
const STATUSES = ['TODO','IN_PROGRESS','DONE'];
const PRIORITIES = ['LOW','MEDIUM','HIGH'];
const MAX_PAGE_SIZE = 100;

const SORTABLE_FIELDS = {
  id: 'id',
  created_at: 'created_at',
  updated_at: 'updated_at',
  title: 'title',
  status: 'status',
  priority: 'priority'
};
```

**Requires validation:** actual column names exist in SQLite schema.

## 4.3 Validation Functions (pseudocode)

### 4.3.1 normalizeQuery(req.query)

- Extract: `status`, `priority`, `q`, `sortBy`, `sortDir`, `page`, `pageSize`
- Trim `q`; if empty → undefined
- Normalize `sortDir` to lowercase if present

### 4.3.2 validateEnums(status, priority)

- if `status` present and not in STATUSES → throw `{code:400, error:"Invalid status"}`
- if `priority` present and not in PRIORITIES → throw `{code:400, error:"Invalid priority"}`

### 4.3.3 validateSorting(sortBy, sortDir)

- if `sortBy` present and not in `SORTABLE_FIELDS` keys → 400 `"Invalid sortBy"`
- if `sortDir` present and not in `asc|desc` → 400 `"Invalid sortDir"`

### 4.3.4 validatePagination(page, pageSize)

- If neither present → paginationDisabled
- If only one present → 400 `"Invalid pagination"` (OD-2)
- Parse ints; if NaN or <1 → 400 `"Invalid pagination"`
- If `pageSize > MAX_PAGE_SIZE` → 400 `"Invalid pagination"`

## 4.4 SQL Builder (pseudocode)

### buildWhere({status, priority, q})

- Clauses and params list as described in Requirements:

  - status exact
  - priority exact
  - q: `LOWER(title) LIKE ? OR LOWER(description) LIKE ?`

- Parameter values use `%${qLower}%`

### buildOrderBy({sortBy, sortDir})

- Default: `ORDER BY id DESC`
- If sortBy provided:

  - col = `SORTABLE_FIELDS[sortBy]`
  - dir = sortDir ? `sortDir.toUpperCase()` : `DESC`
  - return `ORDER BY ${col} ${dir}`

### buildLimitOffset({page, pageSize})

- `LIMIT ? OFFSET ?` with values `pageSize` and `(page-1)*pageSize`

## 4.5 Route Handler Sequence (text)

1. Detect supported params present
2. If none:

   - run existing query, return array

3. Else:

   - normalize + validate
   - build `whereSql`, `params`
   - build `orderSql`
   - if pagination enabled: build limit/offset and include in query
   - run count query `SELECT COUNT(1) AS total FROM tasks ${whereSql}`
   - run list query
   - respond `{items, meta}` (meta includes totals and pagination fields when applied)
