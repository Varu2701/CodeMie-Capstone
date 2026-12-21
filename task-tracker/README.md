# Task Tracker

A simple full-stack task management app (baseline application for the AI-driven SDLC capstone).

## Stack
- Backend: Node.js (>= 22.5) + Express + SQLite (built-in `node:sqlite`)
- Frontend: Plain HTML/CSS/JS (no build step)

## Run locally

Backend (http://localhost:4000):
```
cd backend
npm install
npm start
```

Frontend (http://localhost:3000):
```
cd frontend
npm start
```

## Current features
- Create, view, edit and delete tasks
- Task fields: title, description, status (To Do / In Progress / Done), priority (Low / Medium / High)
- Data persisted in a local SQLite file (`backend/db/tasks.db`)

## API
| Method | Endpoint           | Description    |
|--------|--------------------|----------------|
| GET    | /api/health        | Health check   |
| GET    | /api/tasks         | List tasks (supports filter, search, sort, pagination; see below) |
| GET    | /api/tasks/:id     | Get one task   |
| POST   | /api/tasks         | Create task    |
| PUT    | /api/tasks/:id     | Update task    |
| DELETE | /api/tasks/:id     | Delete task    |

### GET /api/tasks: filtering, search, sorting and pagination

All query parameters are optional and can be combined.

| Parameter  | Type    | Allowed values                                            | Notes                                                     |
|------------|---------|-----------------------------------------------------------|-----------------------------------------------------------|
| `status`   | string  | `TODO`, `IN_PROGRESS`, `DONE`                             | Exact match                                               |
| `priority` | string  | `LOW`, `MEDIUM`, `HIGH`                                   | Exact match                                               |
| `q`        | string  | any text                                                  | Trimmed, case-insensitive substring match on `title` or `description`; empty or blank is ignored. `%` and `_` are matched literally |
| `sortBy`   | string  | `id`, `created_at`, `updated_at`, `title`, `status`, `priority` | Default `id`. Text columns sort alphabetically (e.g. priority sorts HIGH, LOW, MEDIUM) |
| `sortDir`  | string  | `asc`, `desc`                                             | Default `desc` (lowercase only)                           |
| `page`     | integer | >= 1                                                      | Must be sent together with `pageSize`                     |
| `pageSize` | integer | 1 to 100                                                  | Must be sent together with `page`                         |

Ties on the sort column are broken by `id DESC`, so pages are stable. Unknown query parameters are ignored.

#### Response shapes

1. **No supported query parameters** (backward compatible): a bare JSON array of tasks ordered by `id DESC`. The existing frontend relies on this.
2. **Any supported query parameter, without pagination**: `{ "items": [...], "meta": { "total": N } }`.
3. **With `page` and `pageSize`**: `{ "items": [...], "meta": { "total", "page", "pageSize", "totalPages" } }`.

`meta.total` is the number of tasks matching the filters/search (not just the current page). `totalPages` is `ceil(total / pageSize)` (0 when there are no matches). A page beyond the last returns empty `items` with correct `meta`.

> Note: responses 2 and 3 follow the approved API Specification ("enhanced mode"). Only requests with no supported parameters get the bare array.

Example: `GET /api/tasks?status=TODO&q=meet&sortBy=updated_at&sortDir=asc&page=1&pageSize=2`

```json
{
  "items": [
    {
      "id": 1,
      "title": "Alpha",
      "description": "Meet Bob",
      "status": "TODO",
      "priority": "LOW",
      "created_at": "2026-01-01 10:00:00",
      "updated_at": "2026-01-02 10:00:00"
    }
  ],
  "meta": { "total": 1, "page": 1, "pageSize": 2, "totalPages": 1 }
}
```

#### Error responses

Invalid query parameters return **HTTP 400** with body `{ "error": "<message>" }`. Messages are stable. When several parameters are invalid, the first failing check in this order is reported.

| Condition                                                                                 | Error message        |
|-------------------------------------------------------------------------------------------|----------------------|
| `q` repeated (e.g. `q=a&q=b`)                                                             | `Invalid q`          |
| `status` not one of the allowed values (or repeated)                                      | `Invalid status`     |
| `priority` not one of the allowed values (or repeated)                                    | `Invalid priority`   |
| `sortBy` not in the allowlist                                                             | `Invalid sortBy`     |
| `sortDir` not `asc` or `desc`                                                             | `Invalid sortDir`    |
| `page`/`pageSize` not a positive integer, `pageSize` > 100, or only one of the two sent    | `Invalid pagination` |


#### Trying it manually

Start the backend (`npm start` in `backend/`), then:

```
# Legacy behavior: bare array, newest first
curl "http://localhost:4000/api/tasks"

# Filter by status and priority
curl "http://localhost:4000/api/tasks?status=TODO&priority=HIGH"

# Case-insensitive search
curl "http://localhost:4000/api/tasks?q=meet"

# Sort by last update, oldest first
curl "http://localhost:4000/api/tasks?sortBy=updated_at&sortDir=asc"

# Page 2, 20 per page, combined with a filter and sort
curl "http://localhost:4000/api/tasks?status=IN_PROGRESS&sortBy=title&sortDir=asc&page=2&pageSize=20"

# Invalid input returns 400 {"error":"Invalid sortBy"}
curl -i "http://localhost:4000/api/tasks?sortBy=bogus"
```

#### Running the tests

```
cd backend
npm test
```

Tests use an isolated in-memory SQLite database (`TASK_DB_PATH=:memory:`), so your local `backend/db/tasks.db` is never modified. Set `TASK_DB_PATH` to point the server at a different database file.

#### Performance notes (index recommendation)

Measured on an in-memory database with 10,000 tasks, a count plus a page query completed in about 0.2 to 12 ms (the slowest case was a `q` substring search with sorting, which scans the table), well within the 300 ms target. No schema change or index is included. If the dataset grows well beyond that, consider indexes on `status`, `priority` and `updated_at`. Note that `LIKE '%term%'` searches cannot use a normal index.

