/**
 * Nightly SQLite backups. D1 had point-in-time recovery; at home the database
 * is one file, so copy it with SQLite's online backup API (safe while the API
 * is running) into DATA_DIR/backups and keep the newest BACKUP_KEEP copies.
 * Copy that folder off the PC too (another disk, cloud drive) for real safety.
 */
import fs from 'node:fs'
import path from 'node:path'
import type { LocalD1Database } from './d1'

export async function backupNow(db: LocalD1Database, dir: string, keep: number): Promise<string> {
  fs.mkdirSync(dir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const file = path.join(dir, `bountyhub-${stamp}.sqlite`)
  await db.sqlite.backup(file)
  const old = fs
    .readdirSync(dir)
    .filter((f) => /^bountyhub-.*\.sqlite$/.test(f))
    .sort()
    .reverse()
    .slice(keep)
  for (const f of old) fs.rmSync(path.join(dir, f), { force: true })
  return file
}

/** Runs a backup every day at BACKUP_HOUR_UTC (default 03:00 UTC). */
export function scheduleDailyBackups(db: LocalD1Database, dir: string, keep: number, hourUtc: number) {
  const next = () => {
    const now = new Date()
    const at = new Date(now)
    at.setUTCHours(hourUtc, 0, 0, 0)
    if (at <= now) at.setUTCDate(at.getUTCDate() + 1)
    setTimeout(async () => {
      try {
        console.log('[backup] wrote', await backupNow(db, dir, keep))
      } catch (err) {
        console.error('[backup] failed', err)
      }
      next()
    }, at.getTime() - now.getTime()).unref()
  }
  next()
}
