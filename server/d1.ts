/**
 * D1Database-compatible wrapper around a local SQLite file (better-sqlite3).
 *
 * The API code (Drizzle's D1 driver plus a few raw `.prepare()` calls) talks to
 * `env.DB` through the D1 API. This shim implements the parts of that API the
 * app and Drizzle use, so the route code runs unchanged on Node.
 */
import Database from 'better-sqlite3'

type Param = string | number | bigint | boolean | null | undefined | ArrayBuffer | Uint8Array | Date

function normalize(params: Param[]): unknown[] {
  return params.map((p) => {
    if (p === undefined) return null
    if (typeof p === 'boolean') return p ? 1 : 0
    if (p instanceof Date) return p.getTime()
    if (p instanceof ArrayBuffer) return Buffer.from(p)
    if (p instanceof Uint8Array && !Buffer.isBuffer(p)) return Buffer.from(p)
    return p
  })
}

function meta(changes = 0, lastRowId: number | bigint = 0, started = Date.now()) {
  return {
    duration: Date.now() - started,
    changes,
    last_row_id: Number(lastRowId),
    changed_db: changes > 0,
    rows_read: 0,
    rows_written: changes,
    size_after: 0,
  }
}

export class LocalD1PreparedStatement {
  constructor(
    private readonly db: Database.Database,
    readonly sql: string,
    private readonly params: unknown[] = [],
  ) {}

  bind(...values: Param[]): LocalD1PreparedStatement {
    return new LocalD1PreparedStatement(this.db, this.sql, normalize(values))
  }

  private stmt() {
    return this.db.prepare(this.sql)
  }

  /** Synchronous versions, used by batch() inside a transaction. */
  _all<T = Record<string, unknown>>() {
    const started = Date.now()
    const stmt = this.stmt()
    if (stmt.reader) {
      const results = stmt.all(...this.params) as T[]
      return { success: true as const, results, meta: meta(0, 0, started) }
    }
    const info = stmt.run(...this.params)
    return { success: true as const, results: [] as T[], meta: meta(info.changes, info.lastInsertRowid, started) }
  }

  _run() {
    return this._all()
  }

  async all<T = Record<string, unknown>>() {
    return this._all<T>()
  }

  async run<T = Record<string, unknown>>() {
    return this._all<T>()
  }

  async first<T = Record<string, unknown>>(column?: string): Promise<T | null> {
    const stmt = this.stmt()
    if (!stmt.reader) {
      stmt.run(...this.params)
      return null
    }
    const row = stmt.get(...this.params) as Record<string, unknown> | undefined
    if (!row) return null
    if (column) {
      if (!(column in row)) throw new Error(`D1_ERROR: column not found: ${column}`)
      return row[column] as T
    }
    return row as T
  }

  async raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<T[]> {
    const stmt = this.stmt()
    if (!stmt.reader) {
      stmt.run(...this.params)
      return []
    }
    const rows = stmt.raw(true).all(...this.params) as unknown[][]
    if (options?.columnNames) {
      const names = stmt.columns().map((c) => c.name)
      return [names, ...rows] as T[]
    }
    return rows as T[]
  }
}

export class LocalD1Database {
  readonly sqlite: Database.Database

  constructor(file: string) {
    this.sqlite = new Database(file)
    this.sqlite.pragma('journal_mode = WAL')
    this.sqlite.pragma('busy_timeout = 5000')
    // D1 enforces foreign keys; match it.
    this.sqlite.pragma('foreign_keys = ON')
  }

  prepare(query: string): LocalD1PreparedStatement {
    return new LocalD1PreparedStatement(this.sqlite, query)
  }

  /** Runs every statement in one transaction, like D1 does. */
  async batch(statements: LocalD1PreparedStatement[]) {
    const tx = this.sqlite.transaction(() => statements.map((s) => s._all()))
    return tx()
  }

  async exec(query: string) {
    const started = Date.now()
    this.sqlite.exec(query)
    const count = query.split(';').filter((s) => s.trim()).length
    return { count, duration: Date.now() - started }
  }

  async dump(): Promise<ArrayBuffer> {
    const buf = this.sqlite.serialize()
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer
  }

  withSession() {
    return this
  }

  close() {
    this.sqlite.close()
  }
}
