/**
 * R2Bucket-compatible store on the local filesystem.
 *
 * Each object is saved as a file under the media directory, with its content
 * type and other metadata in a `.meta.json` file next to it.
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'

type Meta = {
  key: string
  size: number
  etag: string
  uploaded: string
  httpMetadata?: Record<string, string>
  customMetadata?: Record<string, string>
}

async function toBuffer(value: unknown): Promise<Buffer> {
  if (value === null || value === undefined) return Buffer.alloc(0)
  if (typeof value === 'string') return Buffer.from(value, 'utf8')
  if (value instanceof ArrayBuffer) return Buffer.from(value)
  if (ArrayBuffer.isView(value)) return Buffer.from(value.buffer, value.byteOffset, value.byteLength)
  if (value instanceof Blob) return Buffer.from(await value.arrayBuffer())
  return Buffer.from(await new Response(value as ReadableStream).arrayBuffer())
}

export class LocalR2Bucket {
  constructor(private readonly root: string) {}

  private file(key: string) {
    const resolved = path.resolve(this.root, key)
    if (!resolved.startsWith(path.resolve(this.root) + path.sep)) throw new Error('Invalid key')
    return resolved
  }

  private async readMeta(key: string): Promise<Meta | null> {
    try {
      return JSON.parse(await fs.readFile(this.file(key) + '.meta.json', 'utf8')) as Meta
    } catch {
      return null
    }
  }

  private objectFrom(meta: Meta) {
    return {
      key: meta.key,
      version: meta.etag,
      size: meta.size,
      etag: meta.etag,
      httpEtag: `"${meta.etag}"`,
      uploaded: new Date(meta.uploaded),
      httpMetadata: meta.httpMetadata ?? {},
      customMetadata: meta.customMetadata ?? {},
      storageClass: 'Standard',
      writeHttpMetadata(headers: Headers) {
        for (const [k, v] of Object.entries(meta.httpMetadata ?? {})) {
          const header = k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())
          headers.set(header, v)
        }
      },
    }
  }

  async put(
    key: string,
    value: unknown,
    opts?: { httpMetadata?: Record<string, string> | Headers; customMetadata?: Record<string, string> },
  ) {
    const data = await toBuffer(value)
    const target = this.file(key)
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, data)
    let httpMetadata: Record<string, string> | undefined
    if (opts?.httpMetadata instanceof Headers) {
      httpMetadata = {}
      const ct = opts.httpMetadata.get('content-type')
      if (ct) httpMetadata.contentType = ct
    } else {
      httpMetadata = opts?.httpMetadata
    }
    const meta: Meta = {
      key,
      size: data.length,
      etag: createHash('md5').update(data).digest('hex'),
      uploaded: new Date().toISOString(),
      httpMetadata,
      customMetadata: opts?.customMetadata,
    }
    await fs.writeFile(target + '.meta.json', JSON.stringify(meta))
    return this.objectFrom(meta)
  }

  async head(key: string) {
    const meta = await this.readMeta(key)
    return meta ? this.objectFrom(meta) : null
  }

  async get(key: string) {
    const meta = await this.readMeta(key)
    if (!meta) return null
    const data = await fs.readFile(this.file(key))
    const obj = this.objectFrom(meta)
    return {
      ...obj,
      body: new Blob([data]).stream(),
      bodyUsed: false,
      arrayBuffer: async () => data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
      text: async () => data.toString('utf8'),
      json: async () => JSON.parse(data.toString('utf8')),
      blob: async () => new Blob([data], { type: meta.httpMetadata?.contentType }),
    }
  }

  async delete(keys: string | string[]) {
    for (const key of Array.isArray(keys) ? keys : [keys]) {
      await fs.rm(this.file(key), { force: true })
      await fs.rm(this.file(key) + '.meta.json', { force: true })
    }
  }

  async list(opts?: { prefix?: string; limit?: number }) {
    const out: ReturnType<LocalR2Bucket['objectFrom']>[] = []
    const prefix = opts?.prefix ?? ''
    const limit = opts?.limit ?? 1000
    const walk = async (dir: string) => {
      let entries: import('node:fs').Dirent[]
      try {
        entries = await fs.readdir(dir, { withFileTypes: true })
      } catch {
        return
      }
      for (const e of entries) {
        if (out.length >= limit) return
        const full = path.join(dir, e.name)
        if (e.isDirectory()) await walk(full)
        else if (e.name.endsWith('.meta.json')) {
          const meta = JSON.parse(await fs.readFile(full, 'utf8')) as Meta
          if (meta.key.startsWith(prefix)) out.push(this.objectFrom(meta))
        }
      }
    }
    await walk(this.root)
    return { objects: out, truncated: false, delimitedPrefixes: [] as string[] }
  }
}
