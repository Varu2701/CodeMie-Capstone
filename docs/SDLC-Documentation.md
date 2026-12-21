# Codemie-Capstone - Overall SDLC Documentation

**Project:** CodeMie Capstone (Task Tracker)  
**Scope covered in this consolidation:** GAP-001 / Jira **EPMCDMETST-80477** — “Task list API - Add filtering/search/sorting and pagination for tasks”  
**Repository:** [https://github.com/Varu2701/CodeMie-Capstone](https://github.com/Varu2701/CodeMie-Capstone)  
**Implementation branch:** `feature/EPMCDMETST-80477-task-list-query-capabilities`  
**Implementation/Verified branch HEAD:** `4c958888352e1a07c4bdaecc72c72cec0db359d9`  
**Confluence space:** `codemiecap`

**Approved Confluence sources used (retrieved/verified during this workflow):**

* Requirements (FRD v1.0): **Codemie-Capstone - Requirements** (pageId **3506177**)  
  [https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3506177/Codemie-Capstone+-+Requirements](https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3506177/Codemie-Capstone+-+Requirements)
* Implementation Plan (v1.0): **Codemie-Capstone - Implementation Plan** (pageId **3538945**)  
  [https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3538945/Codemie-Capstone+-+Implementation+Plan](https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3538945/Codemie-Capstone+-+Implementation+Plan)
* API Specification (v1.0): **Codemie-Capstone - API Specification** (pageId **3506198**)  
  [https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3506198/Codemie-Capstone+-+API+Specification](https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3506198/Codemie-Capstone+-+API+Specification)
* LLD (v1.0): **Codemie-Capstone - LLD** (pageId **3244051**)  
  [https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3244051/Codemie-Capstone+-+LLD](https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3244051/Codemie-Capstone+-+LLD)
* Code Review (published/approved earlier in this workflow): **Codemie-Capstone - Code Review** (pageId **3244069**)  
  [https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3244069/Codemie-Capstone+-+Code+Review](https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3244069/Codemie-Capstone+-+Code+Review)
* QA Report (published/approved earlier in this workflow): **Codemie-Capstone - QA Report** (pageId **3866625**)  
  [https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3866625/Codemie-Capstone+-+QA+Report](https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3866625/Codemie-Capstone+-+QA+Report)


**Note:** Items requested by the workflow that were **not** retrieved as separate approved Confluence pages in this run: “Approved FRD” as a separate page, “Architecture documentation”, “HLD”, “Database Design”, “Wireframes”. This consolidated document does not invent their contents; it relies on the pages above.

---

## 1. Project Overview

CodeMie Capstone is a reference full-stack “Task Tracker” application used to practice SDLC activities (requirements, design, implementation, review, QA).

**Technology baseline (as evidenced by repository structure and Confluence docs):**

* **Frontend:** static HTML/CSS/JavaScript under `task-tracker/frontend/`
* **Backend:** Node.js + Express under `task-tracker/backend/`
* **Database:** SQLite used by backend

**Feature delivered in this scope (GAP-001 / EPMCDMETST-80477):**  
Add server-side query capabilities to `GET /api/tasks`, including filtering, search, sorting, and pagination, while maintaining backward compatibility for existing consumers.

---

## 2. Business Requirements

From **Codemie-Capstone - Requirements (FRD v1.0)**, GAP-001 is driven by business needs to improve task browsing as the dataset grows:

* Improve usability when task volume increases (avoid “scroll forever / fetch everything”).
* Reduce load time and bandwidth by returning only relevant/paged results.
* Enable users to locate tasks quickly using filter/search/sort controls.

Traceability: Business needs → GAP-001 → Jira **EPMCDMETST-80477**.

---

## 3. Functional and Non-Functional Requirements

### 3.1 Functional Requirements (FRD v1.0)

**Endpoint:** `GET /api/tasks`

Capabilities required:

* **Pagination** using `page` and `pageSize`, with bounded `pageSize`
* **Filters**: `status`, `priority`
* **Search**: `q` across `title` and `description` (case-insensitive substring)
* **Sorting**: allowlisted `sortBy` and `sortDir`
* **Combination**: filters + search + sort + pagination can be combined
* **Backward compatibility**: no supported query parameters → return legacy response (bare array) ordered by `id DESC`
* **Error handling**: invalid params → deterministic 400 with `{error: "..."}`

### 3.2 Non-Functional Requirements (FRD v1.0)

* **Performance** expectations for typical requests (local dev baseline)
* **Security**: prevent SQL injection and unsafe query construction
* **Compatibility**: preserve current consumers (frontend included)
* **Reliability**: deterministic errors
* **Observability**: log invalid query param errors (called out in requirements; reviewed in code review findings)

---

## 4. Implementation Planning

Source: **Codemie-Capstone - Implementation Plan (v1.0)**

Planned approach:

* Add a dedicated query parsing/validation layer for list queries.
* Build SQL safely:

  + WHERE clauses parameterized (bind params)
  + ORDER BY constrained via allowlist mapping
  + LIMIT/OFFSET for pagination

* Add count query for `meta.total` and compute `totalPages`.
* Maintain legacy behavior when no supported query params are present.
* Add/extend automated test coverage and update documentation.

Work breakdown: **WBS-001 to WBS-013** (analysis, query capabilities, tests, documentation).

---

## 5. System Architecture

No separate “Architecture documentation” page was retrieved in this workflow. Based on retrieved Confluence pages and the repo, the system architecture is:

* **Browser client** calls backend APIs directly (no auth layer referenced).
* **Express API** handles CRUD and list endpoints.
* **SQLite DB** stores tasks.

---

## 6. High-Level Design (HLD)

No separate HLD page was retrieved in this workflow. High-level behavior for the delivered scope:

* Enhance **GET /api/tasks** to support query parameters for list retrieval.
* Decide “mode” at runtime:

  + **Legacy mode**: no supported params → return array
  + **Enhanced mode**: supported param(s) present → validate and return `{items, meta}`

* Provide deterministic validation errors for invalid params.

---

## 7. Low-Level Design (LLD)

Source: **Codemie-Capstone - LLD (v1.0)**

LLD intended structure (as implemented):

* Central module for:

  + Query normalization and validation
  + Enum validation for status/priority
  + Sorting allowlist (column mapping)
  + Pagination validation + bounds

* SQL builder to produce:

  + `WHERE` clauses for `status`, `priority`, and `q`
  + `ORDER BY` from allowlist
  + optional `LIMIT/OFFSET`

* Route code to:

  + Detect supported params
  + Execute count query to compute `meta.total`
  + Execute select query for task records


---

## 8. API and Database Design

### 8.1 API Specification (v1.0)

Source: **Codemie-Capstone - API Specification** (pageId **3506198**)

`GET /api/tasks` supported query parameters:

* `status`: `TODO | IN_PROGRESS | DONE`
* `priority`: `LOW | MEDIUM | HIGH`
* `q`: string (case-insensitive substring match)
* `sortBy`: allowlisted (e.g., `id`, `created_at`, `updated_at`, `title`, `status`, `priority`)
* `sortDir`: `asc | desc`
* `page` and `pageSize` for pagination (with max pageSize limit)

Response patterns described:

* Legacy array response when no supported params provided
* Enhanced `{ items, meta }` response for query usage (pagination meta fields when pagination enabled)

### 8.2 Database design

No separate Confluence “Database Design” page was retrieved. The task fields used in API responses and sorting include:

* `id`, `title`, `description`, `status`, `priority`, `created_at`, `updated_at`

(These are consistent with API specification and backend code’s allowlisted sort columns.)

---

## 9. Development and Implementation (evidence from GitHub)

### 9.1 Branch and commit evidence

* **Branch:** `feature/EPMCDMETST-80477-task-list-query-capabilities`
* **Verified HEAD commit:** `4c958888352e1a07c4bdaecc72c72cec0db359d9`
* **Commit URL:**  
  [https://github.com/Varu2701/CodeMie-Capstone/commit/4c958888352e1a07c4bdaecc72c72cec0db359d9](https://github.com/Varu2701/CodeMie-Capstone/commit/4c958888352e1a07c4bdaecc72c72cec0db359d9)

### 9.2 Files created/modified (from commit content)

**Added**

* `task-tracker/backend/src/app.js` (Express app extraction for testability)
* `task-tracker/backend/src/queries/taskListQuery.js` (query parsing/validation + SQL builder)
* `task-tracker/backend/test/taskListQuery.unit.test.js` (unit tests)

**Modified**

* `task-tracker/backend/src/routes/tasks.js` (enhanced list endpoint; backward compatibility handling)
* `task-tracker/backend/src/server.js` (now imports app)
* `task-tracker/backend/src/db.js` (supports `TASK_DB_PATH` override for test DB isolation)
* `task-tracker/backend/package.json` (test script uses `node --test`)
* `task-tracker/README.md` (documents list query capabilities and usage)

### 9.3 Implementation highlights (verified during code review)

* Validation is strict; invalid values return deterministic 400 errors.
* SQL injection risk mitigated by:

  + allowlisted `sortBy` mapping
  + bound parameters for WHERE values

* Default ordering remains `id DESC` for legacy mode.
* Enhanced mode returns `{ items, meta }` and includes `meta.total` (and pagination metadata when applicable).

---

## 10. Code Review Summary

Source: **Codemie-Capstone - Code Review** (pageId **3244069**)  
[https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3244069/Codemie-Capstone+-+Code+Review](https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3244069/Codemie-Capstone+-+Code+Review)

### 10.1 Code review outcome

* **Overall recommendation:** Recommend with changes (MEDIUM)

### 10.2 Findings (as published)

* **CR-001 (LOW):** Missing logging for invalid query parameters (NFR-005).
* **CR-002 (MEDIUM):** Response-shape ambiguity vs FRD wording: implementation wraps `{items, meta}` when any supported query param is present (not only with pagination). This matches API Spec/Implementation Plan but may need explicit clarification to avoid contract disputes.
* **CR-003 (LOW):** README includes environment-specific performance numbers without benchmark methodology.

---

## 11. QA and Testing Summary

Source: **Codemie-Capstone - QA Report** (pageId **3866625**)  
[https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3866625/Codemie-Capstone+-+QA+Report](https://varunasreeclass92004.atlassian.net/wiki/spaces/codemiecap/pages/3866625/Codemie-Capstone+-+QA+Report)

### 11.1 QA status

* **PASSED**, based on commit-tied local evidence.

### 11.2 QA evidence (commit-tied transcript)

User provided PowerShell transcript showing:

* `git rev-parse HEAD` equals **`4c958888352e1a07c4bdaecc72c72cec0db359d9`**
* `npm ci` succeeded (0 vulnerabilities)
* `npm test` (`node --test`) results:

  + **40 tests executed**
  + pass 40 / fail 0 / cancelled 0 / skipped 0 / todo 0


### 11.3 CI note

No GitHub Actions workflow runs were found for the branch at verification time; QA was validated using local transcript evidence tied to the verified SHA.

---

## 12. Defects and Resolutions

### 12.1 Open items

From Code Review:

* **CR-002 (MEDIUM):** Contract alignment decision required (wrap response for any param vs only for pagination). Not resolved in this workflow.

### 12.2 Minor recommended improvements

* **CR-001 (LOW):** Add logging for invalid query parameters to satisfy NFR-005.
* **CR-003 (LOW):** Adjust README performance claims or add benchmark methodology.

No code changes were made as part of the review/QA/documentation stages.

---

## 13. Final Implementation Status

**Implementation status (feature branch):** Complete for story scope and verified by automated backend tests.

**Readiness statement (evidence-based):**

* Functionality implemented and tests pass at branch head.
* One medium-severity documentation/contract clarification remains open (CR-002).
* CI evidence is absent (0 GH Actions runs); local evidence is available and tied to commit.

---

## 14. GitHub References

* Repo: [https://github.com/Varu2701/CodeMie-Capstone](https://github.com/Varu2701/CodeMie-Capstone)
* Feature branch:  
  [https://github.com/Varu2701/CodeMie-Capstone/tree/feature/EPMCDMETST-80477-task-list-query-capabilities](https://github.com/Varu2701/CodeMie-Capstone/tree/feature/EPMCDMETST-80477-task-list-query-capabilities)
* Implementation commit:  
  [https://github.com/Varu2701/CodeMie-Capstone/commit/4c958888352e1a07c4bdaecc72c72cec0db359d9](https://github.com/Varu2701/CodeMie-Capstone/commit/4c958888352e1a07c4bdaecc72c72cec0db359d9)

Key implementation files:

* `task-tracker/backend/src/routes/tasks.js`
* `task-tracker/backend/src/queries/taskListQuery.js`
* `task-tracker/backend/src/app.js`
* `task-tracker/backend/src/db.js`
* `task-tracker/backend/test/taskListQuery.unit.test.js`

---

## 15. Conclusion

The EPMCDMETST-80477 feature enhances the task listing API with server-side query capabilities (filtering/search/sorting/pagination) and preserves backward compatibility for consumers using `GET /api/tasks` without query parameters. Evidence from the branch head commit plus QA transcript shows the automated backend test suite passes (40/40).

The primary outstanding risk is **contract clarity** (CR-002): whether `{items, meta}` wrapping should occur with any supported query param or only when pagination is requested. This should be explicitly confirmed and reflected consistently across requirements and API specification.
