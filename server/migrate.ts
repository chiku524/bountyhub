/**
 * Applies pending SQL files from drizzle/migrations, the same way
 * `wrangler d1 migrations apply` does: each file runs in a transaction and is
 * recorded in the `d1_migrations` table. A database exported from D1 already
 * has that table, so only migrations added after the export run.
 */
import fs from 'node:fs'
import path from 'node:path'
import type { LocalD1Database } from './d1'

export function applyMigrations(db: LocalD1Database, dir: string): string[] {
  const sqlite = db.sqlite
  sqlite.exec(`CREATE TABLE IF NOT EXISTS d1_migrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
  )`)
  const done = new Set(
    (sqlite.prepare('SELECT name FROM d1_migrations').all() as { name: string }[]).map((r) => r.name),
  )
  const pending = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql') && !done.has(f))
    .sort()
  for (const file of pending) {
    const body = fs.readFileSync(path.join(dir, file), 'utf8').replace(/--> statement-breakpoint/g, '')
    sqlite.transaction(() => {
      sqlite.exec(body)
      sqlite.prepare('INSERT INTO d1_migrations (name) VALUES (?)').run(file)
    })()
    console.log(`[migrate] applied ${file}`)
  }
  return pending
}
