# Codemie-Capstone - Code Review

## Review scope

Independent code review for **Jira: EPMCDMETST-80477** (*“Task list API - Add filtering/search/sorting and pagination for tasks”*) against approved Confluence baselines:

* **Codemie-Capstone - Requirements** (FRD v1.0) — Confluence pageId **3506177**
* **Codemie-Capstone - Implementation Plan** (v1.0) — Confluence pageId **3538945**
* **Codemie-Capstone - API Specification** (v1.0) — Confluence pageId **3506198**
* **Codemie-Capstone - LLD** (v1.0) — Confluence pageId **3244051**
* Also inspected existing Confluence **Codemie-Capstone - Code Review** page (pageId **3244069**) for prior findings.

No QA evidence assumed.

---

## Repository, feature branch, reviewed commit

* **Repo:** [https://github.com/Varu2701/CodeMie-Capstone]("https://github.com/Varu2701/CodeMie-Capstone")
* **Feature branch reviewed (as requested):** `feature/EPMCDMETST-80477-task-list-query-capabilities`
* **Reviewed commit:** `4c958888352e1a07c4bdaecc72c72cec0db359d9` (user provided `4c95888`, matches branch head)

---

## Existing code review findings in Confluence

A Confluence page titled **“Codemie-Capstone - Code Review”** already exists (pageId **3244069**) and contains findings (F-001..F-003). This review re-validates against the actual GitHub implementation at commit `4c95888...`.

---

## Requirements coverage (FRD v1.0)

### Implemented / verified in code

Evidence is from the reviewed commit on the feature branch.

* **FR-001 Pagination + {items, meta}:** Implemented. Requires `page` and `pageSize` together; returns `meta.total/page/pageSize/totalPages`.  
  + Evidence: `task-tracker/backend/src/queries/taskListQuery.js: parseListQuery()`; `task-tracker/backend/src/routes/tasks.js` (GET `/`)

* **FR-002 Backward compatibility:** `GET /api/tasks` with no supported params returns **bare array** ordered by `id DESC`.  
  + Evidence: `task-tracker/backend/src/routes/tasks.js` legacy path; `task-tracker/backend/test/tasks.list.test.js` AC-006

* **FR-003/FR-004 Filtering:** `status` and `priority` filters implemented; invalid values return 400 with stable messages.  
  + Evidence: `parseListQuery()`; `tasks.list.test.js` AC-002/AC-003

* **FR-005 Search (`q`):** Case-insensitive substring match on title/description. Additionally escapes `%` and `_` so they match literally (safe enhancement).  
  + Evidence: `buildListSql()` uses `LOWER(...) LIKE LOWER(?)` with `ESCAPE '!'`; tests `AC-004`, and `%/_` literal test

* **FR-006 Sorting:** Allowlisted `sortBy` columns and `sortDir` (`asc|desc`). Default remains effectively `id DESC` when no params.  
  + Evidence: `SORT_COLUMNS`, `SORT_DIRECTIONS`; tests `AC-005`

* **FR-007 Combined support:** Filters + search + sort + pagination work together; `meta.total` reflects filtered set.  
  + Evidence: `tasks.list.test.js` “FR-007: ... combine”

* **FR-008..FR-012 Validations:** Deterministic 400 with `{error: "..."}`  
  + Evidence: `ERRORS` in `taskListQuery.js`; tests cover invalid inputs

* **FR-013 Documentation update:** README updated with query params, response shapes, error messages, curl examples.  
  + Evidence: `task-tracker/README.md`

### Notable contract alignment point

The implementation returns `{ items, meta }` not only for pagination, but for **any supported query parameter** (e.g. `status=TODO` without pagination). The **API Specification v1.0** explicitly documents an “Enhanced mode” and the **Implementation Plan (WBS-006)** allows “any supported param triggers enhanced behavior”. However, the **FRD FR-001/FR-002 wording** could be read as “wrap only when pagination is used”. This is tracked as a MEDIUM finding below.

---

## Implementation plan task coverage (WBS-001..WBS-013)

Verified by code structure and tests added in this commit:

* **WBS-001:** Sort allowlist mapping exists (`SORT_COLUMNS`) and code comments reference schema.
* **WBS-002..WBS-007:** Central parsing/validation (`parseListQuery`), safe WHERE/ORDER BY/LIMIT/OFFSET building (`buildListSql`), stable 400 messages, backward compatible legacy path.
* **WBS-009..WBS-011:** Unit and integration tests exist using `node:test` and include injection/negative tests.  
  + Evidence: `task-tracker/backend/test/taskListQuery.unit.test.js`, `task-tracker/backend/test/tasks.list.test.js`

* **WBS-012..WBS-013:** README contains endpoint documentation and manual “Trying it manually” + test instructions.

---

## Detailed findings

### CR-001 — Missing logging for invalid query parameters (NFR-005)

* **Severity:** LOW
* **Description:** NFR-005 asks for minimal observability: invalid query param errors should be logged. Current route returns 400 but does not log validation failures.
* **Affected file/location:** `task-tracker/backend/src/routes/tasks.js` — `router.get('/')`, block:

  ```
  const parsed = parseListQuery(req.query);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  ```

* **Expected behavior:** When returning 400 due to invalid query params, log a concise warning (e.g., message + sanitized query).
* **Recommended correction:** Add `console.warn(...)` (or existing logger, if any) before returning 400. Avoid logging sensitive data; here query params are low-risk.

### CR-002 — Response shape for non-pagination queries may be ambiguous vs FRD wording (contract confirmation)

* **Severity:** MEDIUM
* **Description:** Implementation returns `{ items, meta }` whenever *any supported parameter* is present (status/priority/q/sortBy/sortDir/page/pageSize). If stakeholders interpret FRD strictly as “object response only when pagination params provided”, then `GET /api/tasks?status=TODO` should return an **array** (filtered) rather than an object. This behavior *does* match the Implementation Plan and API Specification page.
* **Affected file/location:**  
  + `task-tracker/backend/src/queries/taskListQuery.js` — “enhanced mode” detection via `SUPPORTED_PARAMS`  
  + `task-tracker/backend/src/routes/tasks.js` — returns `{ items, meta: { total } }` when `!parsed.pagination`

* **Expected behavior:** Must match the approved contract (FRD vs API Spec vs Plan).
* **Recommended correction:** Decide and document the single intended contract:  
  + If **FRD interpretation = wrap only for pagination**, change enhanced-mode detection/response to return array for filter/search/sort without `page`/`pageSize`.  
  + If **API Spec/Plan is authoritative**, update/clarify FRD wording to remove ambiguity (no code change needed).

### CR-003 — README includes environment-dependent performance numbers without benchmark methodology

* **Severity:** LOW
* **Description:** README claims specific timings (“0.2 to 12 ms”) that are not reproducible/portable without a benchmark script and environment details.
* **Affected file/location:** `task-tracker/README.md` — “Performance notes (index recommendation)” section
* **Expected behavior:** Avoid hard numbers unless backed by repeatable methodology or clearly labeled as illustrative.
* **Recommended correction:** Rephrase to qualitative guidance, or add a small benchmark script/instructions if keeping quantitative claims.

---

## Severity summary

* **CRITICAL:** 0
* **HIGH:** 0
* **MEDIUM:** 1
* **LOW:** 2

---

## Overall recommendation

**RECOMMEND WITH CHANGES (MEDIUM)**

Core implementation appears correct and well-tested (query validation is strict; SQL injection risk is mitigated via allowlists + bound params; good AC coverage in integration tests). However, **CR-002 (response-shape contract ambiguity)** should be explicitly resolved/approved before proceeding to QA to avoid contract disputes.
