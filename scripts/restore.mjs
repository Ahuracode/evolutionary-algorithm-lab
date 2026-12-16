#!/usr/bin/env node
/** Restore: stop server, then node scripts/restore.mjs backups/<file>.db
 *  Copies over DATABASE_PATH after keeping a .pre-restore copy. */
import { copyFileSync, existsSync } from "node:fs";
const src = process.argv[2];
if (!src || !existsSync(src)) { console.error("usage: node scripts/restore.mjs <backup.db>"); process.exit(1); }
const dest = process.env.DATABASE_PATH ?? "data/app.db";
if (existsSync(dest)) copyFileSync(dest, dest + ".pre-restore");
copyFileSync(src, dest);
console.log(`restored ${src} -> ${dest} (previous kept at ${dest}.pre-restore)`);
