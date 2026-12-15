/**
 * Node entry point for running the BountyHub API outside Cloudflare.
 *
 * It loads the same Hono app the Worker uses (functions/index.ts) and hands it
 * an `env` whose bindings are local stand-ins:
 *   DB            -> SQLite file (better-sqlite3)        server/d1.ts
 *   CACHE         -> SQLite key/value file               server/kv.ts
 *   MEDIA_BUCKET  -> files on disk                       server/r2.ts
 *   AI            -> Ollama                              server/ai.ts
 *   CHAT_ROOM_DO  -> in-process WebSocket rooms          server/chat.ts
 * The hourly Cron Trigger becomes a timer that calls the Worker's scheduled().
 */
import fs from 'node:fs'
import path from 'node:path'
import { createServer } from 'node:http'
import { getRequestListener } from '@hono/node-server'
import worker from '../functions/index'
import { OllamaAI } from './ai'
import { ChatRooms } from './chat'
import { LocalD1Database } from './d1'
import { LocalKV } from './kv'
import { scheduleDailyBackups } from './backup'
import { applyMigrations } from './migrate'
import { LocalR2Bucket } from './r2'

const DATA_DIR = path.resolve(process.env.DATA_DIR ?? './data')
const MIGRATIONS_DIR = path.resolve(process.env.MIGRATIONS_DIR ?? './drizzle/migrations')
const PORT = Number(process.env.PORT ?? 8787)
const HOST = process.env.HOST ?? '0.0.0.0'

fs.mkdirSync(path.join(DATA_DIR, 'media'), { recursive: true })

const db = new LocalD1Database(path.join(DATA_DIR, 'bountyhub.sqlite'))
if (process.env.AUTO_MIGRATE !== 'false') applyMigrations(db, MIGRATIONS_DIR)

const chat = new ChatRooms()

// Plain string settings and secrets come straight from the environment (.env).
const env: Record<string, unknown> = { ...process.env }
env.NODE_ENV = process.env.NODE_ENV ?? 'production'
env.DB = db
env.CACHE = new LocalKV(path.join(DATA_DIR, 'kv.sqlite'))
env.MEDIA_BUCKET = new LocalR2Bucket(path.join(DATA_DIR, 'media'))
env.CHAT_ROOM_DO = chat.namespace
if (process.env.OLLAMA_URL) {
  env.AI = new OllamaAI(process.env.OLLAMA_URL, process.env.OLLAMA_MODEL ?? 'llama3.2:3b')
}

// Workers' ExecutionContext: keep background promises from crashing the process.
const executionCtx = {
  waitUntil(p: Promise<unknown>) {
    Promise.resolve(p).catch((err) => console.error('[waitUntil]', err))
  },
  passThroughOnException() {},
  props: {},
}

// Behind Cloudflare Tunnel the API gets plain HTTP from cloudflared, which sets
// X-Forwarded-Proto: https. Restore the public https URL so links the API builds
// from c.req.url (media uploads, OAuth redirects) don't point at http://.
const TRUST_PROXY = process.env.TRUST_PROXY === 'true'
function withPublicUrl(req: Request): Request {
  if (!TRUST_PROXY || req.headers.get('x-forwarded-proto') !== 'https' || !req.url.startsWith('http:')) return req
  const url = 'https:' + req.url.slice('http:'.length)
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
  return new Request(url, {
    method: req.method,
    headers: req.headers,
    body: hasBody ? req.body : undefined,
    signal: req.signal,
    ...(hasBody ? { duplex: 'half' } : {}),
  } as RequestInit)
}

const listener = getRequestListener((req) => worker.fetch(withPublicUrl(req), env as never, executionCtx as never))
const server = createServer(listener)
server.on('upgrade', (req, socket, head) => {
  if (!chat.handleUpgrade(req, socket, head)) socket.destroy()
})

// Cron: the Worker ran scheduled() at minute 0 of every hour ("0 * * * *").
let cronRunning = false
async function runScheduled() {
  if (cronRunning) return
  cronRunning = true
  const pending: Promise<unknown>[] = []
  console.log('[cron] running hourly jobs')
  try {
    await worker.scheduled(
      { cron: '0 * * * *', scheduledTime: Date.now(), type: 'scheduled', noRetry() {} } as never,
      env as never,
      { ...executionCtx, waitUntil: (p: Promise<unknown>) => pending.push(p) } as never,
    )
    await Promise.allSettled(pending)
  } catch (err) {
    console.error('[cron] failed', err)
  } finally {
    cronRunning = false
  }
}
function scheduleNextHour() {
  const now = new Date()
  const next = new Date(now)
  next.setUTCMinutes(0, 0, 0)
  next.setUTCHours(now.getUTCHours() + 1)
  setTimeout(() => {
    void runScheduled()
    scheduleNextHour()
  }, next.getTime() - now.getTime()).unref()
}
if (process.env.DISABLE_CRON !== 'true') {
  scheduleNextHour()
  // Catch up after the PC was off: run the hourly jobs once shortly after start.
  if (process.env.CRON_ON_START !== 'false') setTimeout(() => void runScheduled(), 15_000).unref()
}

// Nightly database backups (BACKUP_KEEP=0 turns them off).
const BACKUP_KEEP = Number(process.env.BACKUP_KEEP ?? 14)
if (BACKUP_KEEP > 0) {
  scheduleDailyBackups(db, path.join(DATA_DIR, 'backups'), BACKUP_KEEP, Number(process.env.BACKUP_HOUR_UTC ?? 3))
}
server.listen(PORT, HOST, () => {
  console.log(`BountyHub API listening on http://${HOST}:${PORT} (data in ${DATA_DIR})`)
})

function shutdown() {
  console.log('Shutting down')
  server.close()
  setTimeout(() => {
    db.close()
    process.exit(0)
  }, 2000).unref()
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
