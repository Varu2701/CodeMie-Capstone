# Codemie-Capstone — FRD (Design) v1.0

**Project:** Codemie-Capstone (Task Tracker)  
**Scope:** GAP-001 — Server-side filtering/search/sorting and pagination for task listing  
**Jira (read-only reference):** **EPMCDMETST-80477**  
**Baselines (read-only):** Approved Requirements v1.0 and Implementation Plan v1.0  
**Repo (read-only reference):** https://github.com/Varu2701/CodeMie-Capstone (branch `main`)

## 1.1 Purpose

Define design-level functional behavior for enhancing `GET /api/tasks` with filtering/search/sorting/pagination while preserving backward compatibility.

## 1.2 In-Scope Behaviors

### Supported query params

- `status` (enum)
- `priority` (enum)
- `q` (text search)
- `sortBy`, `sortDir` (sorting)
- `page`, `pageSize` (pagination)

### Response shape rules (per approved Requirements v1.0)

- **No supported query params present:** return **array** of tasks ordered by `id DESC`.
- **Pagination params provided (`page` and `pageSize`):** return `{ items, meta }` (with pagination meta).
- **Non-pagination supported params only** (e.g., status/q/sortBy): **Requires validation** (Requirements v1.0 did not explicitly mandate the response wrapper in this case).  
  - Recommendation: keep backward compatible array only for *no supported params*, and return `{items, meta}` for any supported params for consistency.
  - If strict interpretation is desired: return array unless pagination provided. This is an open decision (OD-1).

## 1.3 User Journeys (API consumer)

- **UJ-1 Backward compatible list:** `GET /api/tasks` → array ordered by `id DESC`.
- **UJ-2 Filter/sort/page:** `GET /api/tasks?status=TODO&sortBy=updated_at&sortDir=asc&page=1&pageSize=10` → `{items, meta}`.

## 1.4 Business Rules & Validations

- **Status enum:** `TODO` | `IN_PROGRESS` | `DONE`
- **Priority enum:** `LOW` | `MEDIUM` | `HIGH`
- **Search (`q`):** trimmed; if empty after trim → treated as absent
- **Sorting:**
  - `sortBy` allowlist (mapped to DB columns)
  - `sortDir` allowlist (`asc|desc`)
- **Pagination:**
  - `page >= 1`, `pageSize >= 1`
  - `pageSize <= 100` (BR-004)
  - Pagination should be considered valid only when **both** `page` and `pageSize` are supplied (recommended for deterministic meta). (OD-2)

## 1.5 Alternate Flows / Error Scenarios

- Invalid `status` → `400 { "error": "Invalid status" }`
- Invalid `priority` → `400 { "error": "Invalid priority" }`
- Invalid `sortBy` → `400 { "error": "Invalid sortBy" }`
- Invalid `sortDir` → `400 { "error": "Invalid sortDir" }`
- Invalid pagination (`page/pageSize` missing pair, non-int, <=0, pageSize>100) → `400 { "error": "Invalid pagination" }`

## 1.6 Open Decisions (Require validation)

- **OD-1 Enhanced mode response shape (filter/search/sort without pagination):**

  Decide between:

  - **Option A (uniform enhanced response):** any supported param → `{items, meta}`
  - **Option B (strict to FR-001 wording):** `{items, meta}` only when `page` & `pageSize` provided; otherwise array

- **OD-2 Pagination partial params:**

  Decide if providing only `page` or only `pageSize` is:

  - **invalid pagination (400)** (recommended) or
  - auto-default the missing value (introduces implicit behavior; needs approval)

- **OD-3 Sortable fields depend on DB schema** (`created_at`, `updated_at` existence) — confirm in schema.
