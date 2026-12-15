/**
 * Chat room WebSockets without Durable Objects.
 *
 * On Cloudflare each chat room is a Durable Object that holds its sockets and
 * fans out new messages. On a single Node process an in-memory map of rooms
 * does the same job. `ChatRooms.namespace` mimics the DurableObjectNamespace
 * the routes call (`idFromName` / `get` / `stub.fetch('/broadcast')`), and
 * `handleUpgrade` takes the WebSocket upgrade for `/api/chat/ws` before Hono.
 */
import type { IncomingMessage } from 'node:http'
import type { Duplex } from 'node:stream'
import { WebSocketServer, type WebSocket } from 'ws'

export class ChatRooms {
  private readonly rooms = new Map<string, Set<WebSocket>>()
  private readonly wss = new WebSocketServer({ noServer: true })

  constructor() {
    // Keep idle connections alive through the tunnel and drop dead ones.
    const alive = new WeakSet<WebSocket>()
    this.wss.on('connection', (ws) => {
      alive.add(ws)
      ws.on('pong', () => alive.add(ws))
    })
    setInterval(() => {
      for (const ws of this.wss.clients) {
        if (!alive.has(ws)) {
          ws.terminate()
          continue
        }
        alive.delete(ws)
        ws.ping()
      }
    }, 30_000).unref()
  }

  /** Returns true when the request was a chat WebSocket upgrade and has been handled. */
  handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): boolean {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (url.pathname !== '/api/chat/ws') return false
    const roomId = url.searchParams.get('roomId')
    if (!roomId) {
      socket.end('HTTP/1.1 400 Bad Request\r\n\r\n')
      return true
    }
    this.wss.handleUpgrade(req, socket, head, (ws) => {
      this.wss.emit('connection', ws, req)
      let set = this.rooms.get(roomId)
      if (!set) this.rooms.set(roomId, (set = new Set()))
      set.add(ws)
      ws.on('close', () => {
        set!.delete(ws)
        if (set!.size === 0) this.rooms.delete(roomId)
      })
      // Clients may send pings; chat messages are posted over REST.
      ws.on('message', () => {})
    })
    return true
  }

  broadcast(roomId: string, message: unknown): number {
    const set = this.rooms.get(roomId)
    if (!set) return 0
    const payload = JSON.stringify({ type: 'message', message })
    for (const ws of set) {
      try {
        ws.send(payload)
      } catch {
        // connection closing
      }
    }
    return set.size
  }

  /** DurableObjectNamespace look-alike used by functions/api/chat. */
  get namespace() {
    return {
      idFromName: (name: string) => ({ name, toString: () => name }),
      get: (id: { name: string }) => ({
        fetch: async (input: Request | string, init?: RequestInit) => {
          const req = typeof input === 'string' ? new Request(input, init) : input
          const url = new URL(req.url)
          if (req.method === 'POST' && url.pathname.endsWith('/broadcast')) {
            const body = (await req.json()) as { message: unknown }
            const count = this.broadcast(id.name, body.message)
            return new Response(JSON.stringify({ ok: true, count }))
          }
          if (req.headers.get('Upgrade') === 'websocket') {
            // Upgrades are taken by handleUpgrade before they reach Hono.
            return new Response('WebSocket upgrade must reach the Node server directly', { status: 426 })
          }
          return new Response('Not found', { status: 404 })
        },
      }),
    }
  }
}
