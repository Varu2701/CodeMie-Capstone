const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

// TASK_DB_PATH lets tests use an isolated database (e.g. ':memory:').
const dbFile = process.env.TASK_DB_PATH || path.join(__dirname, '..', 'db', 'tasks.db');
const db = new DatabaseSync(dbFile);

const schema = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
db.exec(schema);

module.exports = db;
