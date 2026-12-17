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
| GET    | /api/tasks         | List tasks     |
| GET    | /api/tasks/:id     | Get one task   |
| POST   | /api/tasks         | Create task    |
| PUT    | /api/tasks/:id     | Update task    |
| DELETE | /api/tasks/:id     | Delete task    |

### GET /api/tasks (list)

Supports filtering, search, sorting, and pagination via query parameters.

#### Query parameters

- `status` (optional): Filter by status (`To Do`, `In Progress`, `Done`)
- `priority` (optional): Filter by priority (`Low`, `Medium`, `High`)
- `q` (optional): Case-insensitive search across task text fields (e.g., title/description)
- `sortBy` (optional): Field to sort by (approved scope: `createdAt`, `updatedAt`, `title`, `status`, `priority`)
- `sortDir` (optional): Sort direction: `asc` or `desc`
- `page` (optional): 1-based page number. When provided (with or without `pageSize`), the response is **paginated**
- `pageSize` (optional): Items per page (default applies when paginating). **Max is 100**

#### Response shapes

- **No query parameters**: returns a JSON array of tasks
- **With pagination (`page` and/or `pageSize`)**: returns an envelope object:
  - `items`: array of tasks
  - `page`: current page (number)
  - `pageSize`: current page size (number)
  - `total`: total matching tasks (number)
  - `totalPages`: total pages (number)

#### Validation errors

Invalid query parameters return HTTP **400** with:
```json
{ "error": "..." }
```

#### Examples (AC1–AC6)

**AC1: No query params (array response)**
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
    "status": "To Do",
    "priority": "Medium",
    "createdAt": "2026-01-01T12:00:00.000Z",
    "updatedAt": "2026-01-01T12:00:00.000Z"
  }
]
```

**AC2: Filter by status**
```
GET /api/tasks?status=Done
```

**AC3: Filter by priority**
```
GET /api/tasks?priority=High
```

**AC4: Search by q**
```
GET /api/tasks?q=grocer
```

**AC5: Sorting**
```
GET /api/tasks?sortBy=updatedAt&sortDir=desc
```

**AC6: Pagination (envelope response)**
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
      "status": "In Progress",
      "priority": "Low",
      "createdAt": "2026-01-01T12:00:00.000Z",
      "updatedAt": "2026-01-02T09:30:00.000Z"
    }
  ],
  "page": 2,
  "pageSize": 10,
  "total": 37,
  "totalPages": 4
}
```

**400 example (validation error, pageSize max 100)**
```
GET /api/tasks?page=1&pageSize=1000
```
Response:
```json
{ "error": "pageSize must be between 1 and 100" }
```
