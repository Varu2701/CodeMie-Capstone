# Implementation Plan & WBS — Version 1.0

**Project:** Codemie-Capstone (Task Tracker)  
**Feature / Gap:** GAP-001 — Server-side filtering/search/sorting and pagination for task listing  
**Baseline Requirements:** *Approved* “Feature Requirements Document (FRD / Requirements) — Version 1.0”  
**Jira Story (read-only reference):** EPMCDMETST-80477 — “Task list API - Add filtering/search/sorting and pagination for tasks”  
**Repo (read-only reference):** https://github.com/Varu2701/CodeMie-Capstone (branch `main`)

---

## 1. Planning Summary

Implement query capabilities on `GET /api/tasks` in the Node/Express/SQLite backend: filtering (`status`, `priority`), text search (`q`), sorting (`sortBy`, `sortDir`), and pagination (`page`, `pageSize`) with a dual response contract:

- **No supported query params:** return **array** (backward compatible), ordered by `id DESC`.
- **With pagination (and/or other supported query params, per agreed behavior):** return `{ items, meta }` including totals.

Deliverables include API behavior, validations and error responses, unit/integration tests, and documentation updates (README/API docs). No UI changes are required by scope.

---

## 2. Project Objectives

- **OBJ-001:** Improve task listing scalability (avoid returning all tasks for large datasets).
- **OBJ-002:** Enable efficient browsing via filter/search/sort/pagination.
- **OBJ-003:** Preserve existing frontend compatibility for `GET /api/tasks` without query parameters.

---

## 3. Approved Scope (What will be implemented)

From the approved requirements (FR-001…FR-013, NFRs, BRs):

- Add query param parsing and validation for `status`, `priority`, `q`, `sortBy`, `sortDir`, `page`, `pageSize`.
- Implement SQL query building:  
  - WHERE clauses for filters and search  
  - ORDER BY allowlisted columns and directions  
  - LIMIT/OFFSET for paging  
  - COUNT query for `meta.total`
- Return correct response shape(s) per FR-001/FR-002.
- Deterministic HTTP 400 errors for invalid inputs with stable error messages.
- Update documentation to describe supported query parameters and response shapes.
- Add automated tests (unit + integration) for acceptance criteria.

---

## 4. Out-of-Scope Activities

- Frontend UI enhancements (search bar, dropdowns, pagination controls).
- Authentication/authorization.
- Changing non-list endpoints (POST/PUT/DELETE) except if a minimal alignment is required for consistent error handling patterns.
- Breaking change to always return `{items, meta}` for all list calls.
- Major DB schema refactor (indexes may be suggested but only included if explicitly required; currently treated as optional).

---

## 5. Requirement-to-Work Mapping (High Level)

| Requirement ID | Summary | Work Areas |
| --- | --- | --- |
| FR-001 | Pagination params + `{items, meta}` response | Backend/API, tests, docs |
| FR-002 | Backward compatible array when no query params | Backend/API, tests, docs |
| FR-003/FR-004 | Filter by status/priority | Backend/API, tests |
| FR-005 | Search `q` across title/description | Backend/API, tests |
| FR-006 | Sorting `sortBy/sortDir` | Backend/API, security, tests |
| FR-007 | Combine filters/search/sort/paging | Backend/API, tests |
| FR-008..FR-012 | Validations + stable 400 errors | Backend/API, tests |
| FR-013 | Documentation updates | Docs |
| NFR-001 | Performance expectation | Backend approach, testing notes |
| NFR-002 | SQL injection prevention | Security/allowlist, tests |
| NFR-003 | Compatibility | API contract + regression tests |
| NFR-004 | Deterministic errors | Validation layer + tests |

---

## 6. Work Breakdown Structure (WBS)

**Legend:**  
**Priority:** P0 (must), P1 (should), P2 (nice-to-have)  
**Complexity:** S (small), M (medium), L (large)  
**Effort:** provisional, in ideal engineering days (i.d.), assuming familiarity with repo.

### Backend Development / API Implementation

#### WBS-001 — Inspect current tasks list endpoint and DB schema

- **Description:** Review `task-tracker/backend/src/routes/tasks.js` list endpoint; confirm tasks table columns (`created_at`, `updated_at`, `title`, `description`, `status`, `priority`) to validate allowed sorting fields.
- **Related Req:** FR-006, R-003 mitigation
- **Jira:** EPMCDMETST-80477
- **Expected outcome:** Confirmed schema + documented column map for safe ORDER BY.
- **Dependencies:** None
- **Priority/Complexity:** P0 / S
- **Est. effort:** 0.25 i.d. (provisional)
- **Completion criteria:** Notes captured in plan execution checklist; allowed sort fields finalized based on schema reality.

#### WBS-002 — Define query parameter contract & parsing rules

- **Description:** Implement a small parsing/validation routine for query params:  
  - `status`, `priority` enum validation  
  - `q` trimming behavior  
  - `sortBy` allowlist mapping to DB columns  
  - `sortDir` allowlist (`asc|desc`)  
  - `page`, `pageSize` positive int validation; apply max pageSize cap (BR-004 = 100) or decide rejection strategy as per FR-012.
- **Related Req:** FR-003..FR-012, BR-004, NFR-004
- **Jira:** EPMCDMETST-80477
- **Expected outcome:** Centralized validation producing deterministic 400 errors.
- **Dependencies:** WBS-001 (for sortBy mapping)
- **Priority/Complexity:** P0 / M
- **Est. effort:** 0.5 i.d. (provisional)
- **Completion criteria:** Unit tests pass for invalid cases; error messages match FRD.

#### WBS-003 — Implement SQL WHERE clause construction for filters & search

- **Description:** Build parameterized WHERE clauses for:  
  - `status = ?`, `priority = ?`  
  - `q`: case-insensitive match on `title` or `description` using `LOWER(...) LIKE LOWER(?)` (or SQLite collation behavior if confirmed).
- **Related Req:** FR-003, FR-004, FR-005, NFR-002
- **Jira:** EPMCDMETST-80477
- **Expected outcome:** Safe, composable WHERE clause + bind params.
- **Dependencies:** WBS-002
- **Priority/Complexity:** P0 / M
- **Est. effort:** 0.75 i.d. (provisional)
- **Completion criteria:** Integration tests confirm correct filtering/search behavior.

#### WBS-004 — Implement sorting with strict allowlist

- **Description:** Translate `sortBy` into a vetted column name (no direct interpolation from user input except through mapping). Apply `sortDir` defaulting strategy and ensure default remains `id DESC` when no params are supplied.
- **Related Req:** FR-006, FR-010, FR-011, NFR-002
- **Jira:** EPMCDMETST-80477
- **Expected outcome:** Safe ORDER BY logic with consistent defaults and validation.
- **Dependencies:** WBS-001, WBS-002
- **Priority/Complexity:** P0 / M
- **Est. effort:** 0.5 i.d. (provisional)
- **Completion criteria:** Sorting tests pass; attempts to inject via sortBy are rejected (400).

#### WBS-005 — Implement pagination (LIMIT/OFFSET) and meta count query

- **Description:** When pagination params are provided, apply LIMIT/OFFSET and compute:  
  - `total` (count of rows matching filter/search)  
  - `totalPages = ceil(total/pageSize)`  
  - return `{items, meta}`.
- **Related Req:** FR-001, FR-007, FR-012, NFR-001
- **Jira:** EPMCDMETST-80477
- **Expected outcome:** Correct pagination behavior and metadata.
- **Dependencies:** WBS-003, WBS-004
- **Priority/Complexity:** P0 / M
- **Est. effort:** 0.75 i.d. (provisional)
- **Completion criteria:** AC-001 tests pass; totals consistent with filters/search.

#### WBS-006 — Backward compatibility logic (array response)

- **Description:** Ensure that when **no supported query params** are present, the endpoint returns the original array response ordered by `id DESC`. Define “supported query params present” logic per FR-002 (e.g., any of: status, priority, q, sortBy, sortDir, page, pageSize triggers enhanced behavior) while preserving requirement intent.
- **Related Req:** FR-002, NFR-003, AC-006
- **Jira:** EPMCDMETST-80477
- **Expected outcome:** Existing frontend continues to function without changes.
- **Dependencies:** WBS-002 (to detect supported params)
- **Priority/Complexity:** P0 / S
- **Est. effort:** 0.25 i.d. (provisional)
- **Completion criteria:** Regression test demonstrates identical shape/order for `GET /api/tasks` with no query.

#### WBS-007 — Standardize error handling and response bodies for list endpoint

- **Description:** Implement deterministic 400 responses with body `{ "error": "<message>" }` for invalid: status, priority, sortBy, sortDir, pagination. Ensure messages align with FRD (FR-008..FR-012).
- **Related Req:** FR-008..FR-012, NFR-004
- **Jira:** EPMCDMETST-80477
- **Expected outcome:** Stable error contract for automation.
- **Dependencies:** WBS-002
- **Priority/Complexity:** P0 / S
- **Est. effort:** 0.25 i.d. (provisional)
- **Completion criteria:** Tests assert status code + exact error messages.

### Database (Only if required)

#### WBS-008 — Verify need for indexes (optional, non-scope unless required)

- **Description:** Evaluate if adding indexes on `status`, `priority`, `updated_at` is necessary to meet NFR-001 for 10k tasks.
- **Related Req:** NFR-001 (informational), RE-003
- **Jira:** EPMCDMETST-80477
- **Expected outcome:** Recommendation only, unless explicitly approved to implement.
- **Dependencies:** WBS-005
- **Priority/Complexity:** P2 / S
- **Est. effort:** 0.25 i.d. (provisional)
- **Completion criteria:** Documented recommendation; no DB change unless separately approved.

### Testing

#### WBS-009 — Unit tests for query parsing/validation

- **Description:** Add unit tests for validation module/routine: enums, sort allowlist, pagination parsing, and error messages.
- **Related Req:** FR-008..FR-012, NFR-004
- **Jira:** EPMCDMETST-80477
- **Expected outcome:** Fast tests covering invalid and edge inputs.
- **Dependencies:** WBS-002
- **Priority/Complexity:** P0 / M
- **Est. effort:** 0.75 i.d. (provisional)
- **Completion criteria:** Unit test suite passes; coverage for all validation branches.

#### WBS-010 — Integration tests for list endpoint behavior (AC-001..AC-006)

- **Description:** Add API-level tests that spin up server against test DB and validate: pagination, filtering, search, sorting, backward compatibility, and combined query behavior.
- **Related Req:** AC-001..AC-006, FR-001..FR-007
- **Jira:** EPMCDMETST-80477
- **Expected outcome:** Automated verification of acceptance criteria.
- **Dependencies:** WBS-003..WBS-007
- **Priority/Complexity:** P0 / M
- **Est. effort:** 1.0 i.d. (provisional)
- **Completion criteria:** All AC tests green; deterministic dataset setup.

#### WBS-011 — Negative tests for SQL injection attempts via sortBy/sortDir/q

- **Description:** Specifically test that allowlist and parameterization prevent injection-like inputs (e.g., `sortBy=id;DROP TABLE...`).
- **Related Req:** NFR-002, FR-010/FR-011
- **Jira:** EPMCDMETST-80477
- **Expected outcome:** Demonstrated safety controls.
- **Dependencies:** WBS-004, WBS-009
- **Priority/Complexity:** P1 / S
- **Est. effort:** 0.5 i.d. (provisional)
- **Completion criteria:** Tests confirm 400 for invalid sortBy/sortDir; DB remains intact.

### Documentation

#### WBS-012 — Update README/API docs with query parameters and examples

- **Description:** Update `task-tracker/README.md` API section:  
  - list endpoint query params  
  - response shape(s) and backward compatibility note  
  - example requests/responses for typical combinations
- **Related Req:** FR-013
- **Jira:** EPMCDMETST-80477
- **Expected outcome:** Clear documentation for users/testers.
- **Dependencies:** WBS-002..WBS-006 (final behavior)
- **Priority/Complexity:** P0 / S
- **Est. effort:** 0.5 i.d. (provisional)
- **Completion criteria:** README updated; examples validated against tests.

### Build / Deployment Preparation (minimal)

#### WBS-013 — Ensure local run instructions cover new query behavior (no tooling changes)

- **Description:** Confirm no changes needed to startup scripts; add a short section on testing endpoints manually (curl examples).
- **Related Req:** FR-013
- **Jira:** EPMCDMETST-80477
- **Expected outcome:** Smooth developer validation.
- **Dependencies:** WBS-012
- **Priority/Complexity:** P1 / S
- **Est. effort:** 0.25 i.d. (provisional)
- **Completion criteria:** Manual steps documented and reproducible.

---

## 7. Task Dependencies (Graph)

- **WBS-001 → WBS-002 → (WBS-003, WBS-004) → WBS-005 → WBS-006 → WBS-010**
- **WBS-002 → WBS-007**
- **WBS-002 → WBS-009 → WBS-011**
- **(WBS-006) → WBS-012 → WBS-013**
- **WBS-005 → WBS-008 (optional)**

---

## 8. Implementation Sequence (Suggested)

1. **WBS-001** inspect endpoint/schema
2. **WBS-002** implement parsing/validation
3. **WBS-003** add filtering/search SQL
4. **WBS-004** add allowlisted sorting
5. **WBS-005** add pagination + count/meta
6. **WBS-006** enforce backward compatibility behavior
7. **WBS-007** finalize deterministic error responses
8. **WBS-009** unit tests for parsing/validation
9. **WBS-010** integration tests for ACs
10. **WBS-011** injection/negative tests
11. **WBS-012** documentation updates
12. **WBS-013** final runbook/manual test notes
13. **WBS-008** optional perf/index recommendation

---

## 9. Suggested Milestones

- **M1 — API Contract & Validation Complete:** WBS-001..WBS-002
- **M2 — Query Functionality Complete:** WBS-003..WBS-006
- **M3 — Quality Gate (Tests + Errors):** WBS-007, WBS-009..WBS-011
- **M4 — Documentation Ready:** WBS-012..WBS-013
- **M5 — Optional Perf Notes:** WBS-008

---

## 10. Estimates and Assumptions

### Provisional effort estimate (implementation + tests + docs)

- Backend/API (WBS-001..WBS-007): ~3.25 i.d.
- Testing (WBS-009..WBS-011): ~2.25 i.d.
- Docs/Runbook (WBS-012..WBS-013): ~0.75 i.d.
- **Total (P0+P1): ~6.25 ideal days** (provisional)

### Assumptions

- Existing test framework is present or can be added without major tooling changes (if absent, effort may increase).
- SQLite schema supports referenced columns (`created_at`, `updated_at`); if not, allowed sort fields will be adjusted per WBS-001 findings.
- No UI changes required; acceptance is API-focused.

---

## 11. Technical Dependencies

- Node.js/Express routing structure in `task-tracker/backend/src/routes/tasks.js`.
- SQLite driver usage pattern (prepared statements / parameter binding).
- Ability to run integration tests against a controlled database (in-memory SQLite or temp file DB).

---

## 12. Risks and Mitigations

- **R-001 Dual response shape confusion:** Mitigate via explicit docs + tests; keep backward compatibility strictly for “no params” case.
- **R-002 SQL injection via ORDER BY:** Mitigate with strict allowlist mapping, never interpolate raw input.
- **R-003 Missing/renamed DB columns:** Mitigate by verifying schema (WBS-001) and limiting allowlist to existing columns.
- **R-004 Offset pagination performance:** Mitigate with pageSize cap (BR-004) and optional index recommendations (WBS-008).

---

## 13. Testing Strategy

- **Unit tests:** validate parsing/validation functions; exhaustive invalid input coverage.
- **Integration tests:** seed tasks, call `GET /api/tasks` with combinations; verify ordering, filters, meta, and backward-compatible array response.
- **Regression:** ensure existing frontend call `GET /api/tasks` still returns array in expected order.
- **Security tests:** invalid sortBy/sortDir injection-like values return 400.

---

## 14. Documentation Activities

- Update README list endpoint with:  
  - query params table  
  - response shapes and examples  
  - error responses table  
  - sample curl commands for typical scenarios

---

## 15. Definition of Done (DoD)

- All requirements FR-001..FR-013 met (or explicitly documented deviations approved).
- AC-001..AC-006 pass via automated tests.
- No change required to existing frontend for basic list rendering.
- README updated with list query documentation and examples.
- Code uses parameter binding and allowlisted sort fields (no SQL injection vector introduced).
- All tests green in CI/local run (as applicable).

---

## 16. Jira Reference

- **EPMCDMETST-80477** (Story) — read-only reference for scope tracking.

---

## 17. Requirement Traceability (Tasks → Requirements)

| WBS Task | Requirements Covered |
| --- | --- |
| WBS-002 | FR-003..FR-012, NFR-004 |
| WBS-003 | FR-003, FR-004, FR-005, NFR-002 |
| WBS-004 | FR-006, FR-010, FR-011, NFR-002 |
| WBS-005 | FR-001, FR-007, FR-012 |
| WBS-006 | FR-002, NFR-003 |
| WBS-007 | FR-008..FR-012 |
| WBS-010 | AC-001..AC-006 (FR-001..FR-007) |
| WBS-012 | FR-013 |
