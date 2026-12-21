# Codemie-Capstone — HLD v1.0

**Project:** Codemie-Capstone (Task Tracker)  
**Scope:** GAP-001 — Server-side filtering/search/sorting and pagination for task listing  
**Jira (read-only reference):** **EPMCDMETST-80477**  
**Baselines (read-only):** Approved Requirements v1.0 and Implementation Plan v1.0  
**Repo (read-only reference):** https://github.com/Varu2701/CodeMie-Capstone (branch `main`)

## 3.1 Overview

Enhance `GET /api/tasks` through a request pipeline:

1. Detect supported query params
2. Validate & normalize
3. Build SQL fragments safely
4. Execute list query (+ count query if needed)
5. Format response (array vs `{items, meta}`)

## 3.2 Logical Components (within backend)

- **TasksRouteController** (existing route handler)
- **QueryValidator**
  - validates enums, sort allowlist, pagination
  - outputs normalized query object

- **TaskListQueryBuilder**
  - builds `whereSql`, `params`, `orderSql`, `limitOffsetSql`

- **TaskRepository (sqlite adapter)** (existing db usage pattern)
  - executes `.all()` for list, `.get()` for count

## 3.3 API Boundary

- `GET /api/tasks` is the only endpoint changed in this scope.
- Other CRUD endpoints remain unchanged.

## 3.4 High-level Algorithm

- If **no supported query params**: run existing SQL `SELECT * FROM tasks ORDER BY id DESC` and return array.
- Else:
  - validate/normalize
  - build WHERE params + ORDER BY
  - if pagination applied: add LIMIT/OFFSET
  - run COUNT with same WHERE
  - run SELECT list query
  - return `{items, meta}`

## 3.5 Error Handling (HLD)

- Validation errors → 400 with specific `{error: "..."}`
- DB execution errors → follow existing pattern (requires validation from repo; typically 500 + error message)
