const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const dbFile = path.join(__dirname, '..', 'db', 'tasks.db');
const db = new DatabaseSync(dbFile);

const schema = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
db.exec(schema);

module.exports = db;
