/**
 * Maintenance commands for the self-hosted API.
 *
 *   node dist-server/cli.mjs import <d1-export.sql> [--force]
 *       Loads a `wrangler d1 export` dump into DATA_DIR/bountyhub.sqlite.
 *   node dist-server/cli.mjs backup
 *       Writes a backup copy to DATA_DIR/backups right now.
 *   node dist-server/cli.mjs migrate
 *       Applies pending migrations without starting the server.
 *
 * In Docker: docker compose run --rm api node dist-server/cli.mjs <command>
 */
import fs from 'node:fs'
import path from 'node:path'
import { backupNow } from './backup'
import { LocalD1Database } from './d1'
import { applyMigrations } from './migrate'

const DATA_DIR = path.resolve(process.env.DATA_DIR ?? './data')
const DB_FILE = path.join(DATA_DIR, 'bountyhub.sqlite')
const MIGRATIONS_DIR = path.resolve(process.env.MIGRATIONS_DIR ?? './drizzle/migrations')
const [cmd, ...args] = process.argv.slice(2)

function fail(msg: string): never {
  console.error(msg)
  process.exit(1)
}

fs.mkdirSync(DATA_DIR, { recursive: true })

if (cmd === 'import') {
  const dump = args.find((a) => !a.startsWith('--'))
  if (!dump || !fs.existsSync(dump)) fail('Usage: cli.mjs import <d1-export.sql> [--force]')
  const force = args.includes('--force')
  if (fs.existsSync(DB_FILE)) {
    const probe = new LocalD1Database(DB_FILE)
    const tables = probe.sqlite
      .prepare("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .get() as { n: number }
    probe.close()
    if (tables.n > 0 && !force) {
      fail(`${DB_FILE} already has ${tables.n} tables. Re-run with --force to replace it (a backup is taken first).`)
    }
    if (tables.n > 0) {
      const keep = path.join(DATA_DIR, 'backups', `before-import-${Date.now()}.sqlite`)
      fs.mkdirSync(path.dirname(keep), { recursive: true })
      fs.copyFileSync(DB_FILE, keep)
      console.log(`Saved the old database to ${keep}`)
    }
    for (const f of [DB_FILE, DB_FILE + '-wal', DB_FILE + '-shm']) fs.rmSync(f, { force: true })
  }
  const db = new LocalD1Database(DB_FILE)
  db.sqlite.pragma('foreign_keys = OFF')
  const sql = fs.readFileSync(dump, 'utf8')
  db.sqlite.transaction(() => db.sqlite.exec(sql))()
  db.sqlite.pragma('foreign_keys = ON')
  const problems = db.sqlite.pragma('foreign_key_check') as unknown[]
  const tables = db.sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all() as { name: string }[]
  console.log(`Imported ${tables.length} tables from ${dump}`)
  for (const t of ['users', 'posts', 'answers', 'virtual_wallets', 'd1_migrations']) {
    if (tables.some((x) => x.name === t)) {
      const { n } = db.sqlite.prepare(`SELECT count(*) AS n FROM "${t}"`).get() as { n: number }
      console.log(`  ${t}: ${n} rows`)
    }
  }
  if (problems.length) console.warn(`Warning: ${problems.length} foreign key problems (same data as on D1).`)
  const applied = applyMigrations(db, MIGRATIONS_DIR)
  if (applied.length) console.log(`Applied ${applied.length} newer migrations`)
  db.close()
} else if (cmd === 'backup') {
  const db = new LocalD1Database(DB_FILE)
  console.log('Wrote', await backupNow(db, path.join(DATA_DIR, 'backups'), Number(process.env.BACKUP_KEEP ?? 14)))
  db.close()
} else if (cmd === 'migrate') {
  const db = new LocalD1Database(DB_FILE)
  const applied = applyMigrations(db, MIGRATIONS_DIR)
  console.log(applied.length ? `Applied ${applied.length} migrations` : 'Database is up to date')
  db.close()
} else {
  fail('Commands: import <file.sql> [--force] | backup | migrate')
}
