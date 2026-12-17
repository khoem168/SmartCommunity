const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const mysql = require("mysql2/promise");
const dotenv = require("dotenv");
const { connectionOptions } = require("../config/dbOptions");

const projectRoot = path.resolve(__dirname, "../../..");

// The checked-in dump uses one CREATE/ALTER statement per semicolon-terminated
// block. Copy only its DDL; never import demo users, passwords or activity rows.
// Also inline `AUTO_INCREMENT PRIMARY KEY` on `CREATE TABLE` so cloud MySQL
// engines like TiDB Cloud Starter (which forbid adding AUTO_INCREMENT via
// ALTER TABLE MODIFY after creation) initialize cleanly on the first run.
const schemaStatements = (sql) => {
  const raw = sql.match(/^(?:CREATE TABLE|ALTER TABLE) `[^`]+`[^;]*;/gm) || [];
  const expected = (sql.match(/^(?:CREATE TABLE|ALTER TABLE) /gm) || []).length;
  if (!raw.length || raw.length !== expected) {
    throw new Error("The base SQL layout changed; review the schema before importing.");
  }

  const autoIncTables = new Set();
  for (const stmt of raw) {
    const m = stmt.match(/^ALTER TABLE `([^`]+)`\s+MODIFY `id` int\(11\) NOT NULL AUTO_INCREMENT/m);
    if (m) autoIncTables.add(m[1]);
  }

  const normalized = [];
  for (let stmt of raw) {
    // Skip standalone AUTO_INCREMENT MODIFY statements (already inlined in CREATE TABLE)
    if (/^ALTER TABLE `[^`]+`\s+MODIFY `id` int\(11\) NOT NULL AUTO_INCREMENT/m.test(stmt)) {
      continue;
    }

    // Inline PRIMARY KEY + AUTO_INCREMENT into CREATE TABLE
    const createMatch = stmt.match(/^CREATE TABLE `([^`]+)`/);
    if (createMatch && autoIncTables.has(createMatch[1])) {
      stmt = stmt.replace(
        /^(\s*`id`\s+int\(11\)\s+NOT NULL),/m,
        "$1 AUTO_INCREMENT PRIMARY KEY,",
      );
      if (createMatch[1] === "internship_applications") {
        stmt = stmt.replace(
          "enum('pending','reviewed','shortlisted','accepted','rejected')",
          "enum('pending','reviewed','shortlisted','approved','accepted','rejected')",
        );
      }
      if (createMatch[1] === "notifications") {
        stmt = stmt.replace(
          "enum('mentorship','session','internship','message','skill_exchange','system')",
          "enum('mentorship','session','internship','message','skill_exchange','forum','system')",
        );
      }
    }

    // Remove redundant ADD PRIMARY KEY (`id`) from index ALTER statements
    const alterMatch = stmt.match(/^ALTER TABLE `([^`]+)`/);
    if (alterMatch && autoIncTables.has(alterMatch[1]) && /ADD PRIMARY KEY \(`id`\)/.test(stmt)) {
      stmt = stmt.replace(/\s*ADD PRIMARY KEY \(`id`\),?\s*/g, "\n  ");
      stmt = stmt.replace(/ALTER TABLE `([^`]+)`\s*;/, "");
      if (!stmt.trim()) continue;
    }

    normalized.push(stmt);
  }
  return normalized;
};

const initializeEmptyDatabase = async (connection, statements) => {
  const [tables] = await connection.query("SHOW FULL TABLES");
  if (tables.length) {
    throw new Error("Database is not empty. No changes made; use migrations for an existing database.");
  }
  // DDL commits individually in MySQL/TiDB. On failure, inspect the partial schema
  // rather than deleting it automatically or retrying against existing tables.
  for (const statement of statements) await connection.query(statement);
};

const targetOptions = (target) => {
  for (const key of ["DB_HOST", "DB_PORT", "DB_USER", "DB_PASSWORD", "DB_NAME"]) {
    if (!target[key]?.trim()) throw new Error(`${key} is required in the target environment file.`);
  }
  // Railway's MYSQLHOST resolves only inside Railway; this script and Vercel
  // must go through the public TCP proxy instead.
  if (/\.railway\.internal$/i.test(target.DB_HOST.trim())) {
    throw new Error("DB_HOST is Railway's private address. Use the host and port from MYSQL_PUBLIC_URL.");
  }
  return { ...connectionOptions(target), connectTimeout: 20000 };
};

const run = async (args = process.argv.slice(2)) => {
  const statements = schemaStatements(fs.readFileSync(path.join(projectRoot, "final_pro.sql"), "utf8"));
  if (!args.includes("--apply")) {
    console.log(`Preview: ${statements.length} schema statements; no demo accounts or data will be imported.`);
    console.log("To initialize a new empty database: node backend/src/scripts/bootstrapDb.js --env-file backend/.env.tidb --apply");
    return;
  }
  const envIndex = args.indexOf("--env-file");
  if (envIndex < 0 || !args[envIndex + 1] || args[envIndex + 1].startsWith("--")) {
    throw new Error("An explicit --env-file is required; local backend/.env is never used as the target.");
  }
  const target = dotenv.parse(fs.readFileSync(path.resolve(args[envIndex + 1])));
  const opts = targetOptions(target);
  const dbName = opts.database;
  // Connect without selecting DB first so CREATE DATABASE IF NOT EXISTS works on fresh TiDB Cloud clusters
  const bootstrapOpts = { ...opts };
  delete bootstrapOpts.database;
  const connection = await mysql.createConnection(bootstrapOpts);
  try {
    const [[server]] = await connection.query("SELECT VERSION() AS version");
    const [[tls]] = await connection.query("SHOW SESSION STATUS LIKE 'Ssl_cipher'");
    console.log(`Connected to ${server.version}; connection encrypted: ${tls?.Value ? "yes" : "no"}.`);
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName.replace(/`/g, "")}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`,
    );
    await connection.changeUser({ database: dbName });
    await initializeEmptyDatabase(connection, statements);
    console.log("Base schema initialized. Applying current migrations and course catalog...");
  } finally {
    await connection.end();
  }
  const result = spawnSync(process.execPath, [path.join(__dirname, "migrateDb.js")], {
    cwd: path.join(projectRoot, "backend"),
    // Blank values still count as set, so the child's dotenv cannot fill the
    // TLS settings in from the local backend/.env.
    env: { ...process.env, ...target, DB_SSL: target.DB_SSL || "", DB_SSL_CA: target.DB_SSL_CA || "" },
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("Migration failed. Inspect the database before retrying; it will not be reset automatically.");
  console.log("Hosted database initialization completed.");
};

if (require.main === module) {
  run().catch((error) => {
    console.error("Database initialization failed:", error.message);
    process.exitCode = 1;
  });
}

module.exports = { schemaStatements, initializeEmptyDatabase, targetOptions };
