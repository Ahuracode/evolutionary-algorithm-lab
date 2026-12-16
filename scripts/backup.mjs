#!/usr/bin/env node
/** Backup SQLite DB (VACUUM INTO). Usage: node scripts/backup.mjs [out.db] */
import { openDb } from "../server/db.mjs";
import { mkdirSync } from "node:fs";
const out = process.argv[2] ?? `backups/app-${new Date().toISOString().slice(0,19).replace(/[:T]/g,"-")}.db`;
mkdirSync(out.includes("/") ? out.slice(0, out.lastIndexOf("/")) : ".", { recursive: true });
const db = openDb(process.env.DATABASE_PATH ?? "data/app.db");
db.exec(`VACUUM INTO '${out.replace(/'/g, "''")}'`);
console.log("backup written:", out);
