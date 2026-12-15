/**
 * KVNamespace-compatible store kept in a small SQLite file.
 *
 * The API only uses KV for a stats cache and rate-limit counters, so a table
 * with an expiry column is enough and saves running Redis.
 */
import Database from 'better-sqlite3'

type GetType = 'text' | 'json' | 'arrayBuffer' | 'stream'

export class LocalKV {
  private readonly db: Database.Database

  constructor(file: string) {
    this.db = new Database(file)
    this.db.pragma('journal_mode = WAL')
    this.db.exec(
      'CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value BLOB NOT NULL, metadata TEXT, expires_at INTEGER)',
    )
    // Drop expired entries every 10 minutes.
    setInterval(() => this.purge(), 10 * 60 * 1000).unref()
  }

  private purge() {
    this.db.prepare('DELETE FROM kv WHERE expires_at IS NOT NULL AND expires_at <= ?').run(Date.now())
  }

  private row(key: string) {
    const row = this.db
      .prepare('SELECT value, metadata, expires_at FROM kv WHERE key = ?')
      .get(key) as { value: Buffer | string; metadata: string | null; expires_at: number | null } | undefined
    if (!row) return null
    if (row.expires_at !== null && row.expires_at <= Date.now()) {
      this.db.prepare('DELETE FROM kv WHERE key = ?').run(key)
      return null
    }
    return row
  }

  private decode(value: Buffer | string, type: GetType) {
    const buf = Buffer.isBuffer(value) ? value : Buffer.from(value)
    if (type === 'arrayBuffer') return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
    if (type === 'stream') return new Blob([new Uint8Array(buf)]).stream()
    const text = buf.toString('utf8')
    return type === 'json' ? JSON.parse(text) : text
  }

  async get(key: string, opts?: GetType | { type?: GetType }) {
    const type: GetType = (typeof opts === 'string' ? opts : opts?.type) ?? 'text'
    const row = this.row(key)
    return row ? this.decode(row.value, type) : null
  }

  async getWithMetadata(key: string, opts?: GetType | { type?: GetType }) {
    const type: GetType = (typeof opts === 'string' ? opts : opts?.type) ?? 'text'
    const row = this.row(key)
    if (!row) return { value: null, metadata: null }
    return { value: this.decode(row.value, type), metadata: row.metadata ? JSON.parse(row.metadata) : null }
  }

  async put(
    key: string,
    value: string | ArrayBuffer | ArrayBufferView | ReadableStream,
    opts?: { expiration?: number; expirationTtl?: number; metadata?: unknown },
  ) {
    let buf: Buffer
    if (typeof value === 'string') buf = Buffer.from(value, 'utf8')
    else if (value instanceof ArrayBuffer) buf = Buffer.from(value)
    else if (ArrayBuffer.isView(value)) buf = Buffer.from(value.buffer, value.byteOffset, value.byteLength)
    else buf = Buffer.from(await new Response(value).arrayBuffer())
    let expiresAt: number | null = null
    if (opts?.expirationTtl) expiresAt = Date.now() + opts.expirationTtl * 1000
    else if (opts?.expiration) expiresAt = opts.expiration * 1000
    this.db
      .prepare('INSERT OR REPLACE INTO kv (key, value, metadata, expires_at) VALUES (?, ?, ?, ?)')
      .run(key, buf, opts?.metadata === undefined ? null : JSON.stringify(opts.metadata), expiresAt)
  }

  async delete(key: string) {
    this.db.prepare('DELETE FROM kv WHERE key = ?').run(key)
  }

  async list(opts?: { prefix?: string; limit?: number; cursor?: string }) {
    const prefix = opts?.prefix ?? ''
    const limit = Math.min(opts?.limit ?? 1000, 1000)
    const offset = opts?.cursor ? parseInt(opts.cursor, 10) || 0 : 0
    const rows = this.db
      .prepare(
        `SELECT key, metadata, expires_at FROM kv
         WHERE key >= ? AND key < ? AND (expires_at IS NULL OR expires_at > ?)
         ORDER BY key LIMIT ? OFFSET ?`,
      )
      .all(prefix, prefix + '￿', Date.now(), limit + 1, offset) as {
      key: string
      metadata: string | null
      expires_at: number | null
    }[]
    const complete = rows.length <= limit
    const keys = rows.slice(0, limit).map((r) => ({
      name: r.key,
      ...(r.expires_at ? { expiration: Math.floor(r.expires_at / 1000) } : {}),
      ...(r.metadata ? { metadata: JSON.parse(r.metadata) } : {}),
    }))
    return complete
      ? { keys, list_complete: true as const, cacheStatus: null }
      : { keys, list_complete: false as const, cursor: String(offset + limit), cacheStatus: null }
  }
}
