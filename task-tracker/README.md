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
- Task fields: title, description, status (TODO / IN_PROGRESS / DONE), priority (LOW / MEDIUM / HIGH)
- Data persisted in a local SQLite file (`backend/db/tasks.db`)

## API
| Method | Endpoint           | Description    |
|--------|--------------------|----------------|
| GET    | /api/health        | Health check   |
| GET    | /api/tasks         | List tasks     |
| GET    | /api/tasks/:id     | Get one task   |
| POST   | /api/tasks         | Create task    |
| PUT    | /api/tasks/:id     | Update task    |
| DELETE | /api/tasks/:id     | Delete task    |

## GET /api/tasks

Lists tasks. Supports filtering, search, sorting, and optional pagination via query parameters.

### Query parameters

- `status` (optional): Filter by status (`TODO`, `IN_PROGRESS`, `DONE`)
- `priority` (optional): Filter by priority (`LOW`, `MEDIUM`, `HIGH`)
- `q` (optional): Case-insensitive search across task text fields (e.g., title/description)
- `sortBy` (optional): Field to sort by (allowlist: `id`, `created_at`, `updated_at`, `priority`, `status`)
- `sortDir` (optional): Sort direction: `asc` or `desc`
- `page` (optional): 1-based page number. **Only valid when provided together with `pageSize`.**
- `pageSize` (optional): Items per page. **Only valid when provided together with `page`.** (Max is 100)

### Response shapes

- **No pagination** (including filters/search/sort without pagination): returns a JSON array of tasks
- **With pagination** (requires **both** `page` and `pageSize`): returns an envelope object:
  - `items`: array of tasks
  - `meta`:
    - `total`: total matching tasks (number)
    - `page`: current page (number)
    - `pageSize`: current page size (number)
    - `totalPages`: total pages (number)

### Validation errors

Invalid query parameters return HTTP **400** with:
```json
{ "error": "..." }
```

### Examples

**Array response (no pagination)**
```
GET /api/tasks
```
Response:
```json
[
  {
    "id": 1,
    "title": "Buy groceries",
    "description": "Milk and eggs",
    "status": "TODO",
    "priority": "MEDIUM",
    "created_at": "2026-01-01T12:00:00.000Z",
    "updated_at": "2026-01-01T12:00:00.000Z"
  }
]
```

**Filter by status**
```
GET /api/tasks?status=DONE
```

**Filter by priority**
```
GET /api/tasks?priority=HIGH
```

**Search by q**
```
GET /api/tasks?q=grocer
```

**Sorting**
```
GET /api/tasks?sortBy=updated_at&sortDir=desc
```

**Pagination (envelope response)**
```
GET /api/tasks?page=2&pageSize=10
```
Response:
```json
{
  "items": [
    {
      "id": 11,
      "title": "Example task",
      "description": "",
      "status": "IN_PROGRESS",
      "priority": "LOW",
      "created_at": "2026-01-01T12:00:00.000Z",
      "updated_at": "2026-01-02T09:30:00.000Z"
    }
  ],
  "meta": {
    "total": 37,
    "page": 2,
    "pageSize": 10,
    "totalPages": 4
  }
}
```

**400 example (validation error, only one of page/pageSize provided)**
```
GET /api/tasks?page=1
```
Response:
```json
{ "error": "page and pageSize must be provided together" }
```

**400 example (validation error, pageSize max 100)**
```
GET /api/tasks?page=1&pageSize=1000
```
Response:
```json
{ "error": "pageSize must be between 1 and 100" }
```
