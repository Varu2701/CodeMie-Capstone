# Codemie-Capstone — API Specification v1.0

**Project:** Codemie-Capstone (Task Tracker)  
**Scope:** GAP-001 — Server-side filtering/search/sorting and pagination for task listing  
**Jira (read-only reference):** **EPMCDMETST-80477**  
**Baselines (read-only):** Approved Requirements v1.0 and Implementation Plan v1.0  
**Repo (read-only reference):** https://github.com/Varu2701/CodeMie-Capstone (branch `main`)

## 5.1 GET /api/tasks

### Auth

None.

### Query Parameters

| Name | Type | Allowed | Notes |
| --- | --- | --- | --- |
| status | string | TODO, IN_PROGRESS, DONE | exact match |
| priority | string | LOW, MEDIUM, HIGH | exact match |
| q | string | any | trimmed; empty => ignored |
| sortBy | string | id, created_at, updated_at, title, status, priority | allowlisted |
| sortDir | string | asc, desc | default desc |
| page | int | >=1 | requires pageSize |
| pageSize | int | 1..100 | requires page |

### 200 Response — No supported query params

* Body: `Task[]` (array), ordered by `id DESC`

### 200 Response — Enhanced mode

```json
{
  "items": [/* Task[] */],
  "meta": {
    "total": 57,
    "page": 1,
    "pageSize": 10,
    "totalPages": 6
  }
}
```

* `meta.total` always reflects filtered/search total.
* Pagination meta fields appear when pagination is enabled.

### 400 Responses

* `{ "error": "Invalid status" }`
* `{ "error": "Invalid priority" }`
* `{ "error": "Invalid sortBy" }`
* `{ "error": "Invalid sortDir" }`
* `{ "error": "Invalid pagination" }`

### Task Schema (as currently returned)

* `id: integer`
* `title: string`
* `description: string | null`
* `status: string`
* `priority: string`
* `created_at: string (datetime text)`
* `updated_at: string (datetime text)`
