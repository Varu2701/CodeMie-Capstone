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
