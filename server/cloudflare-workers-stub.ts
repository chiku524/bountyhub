/**
 * Build-time stand-in for the `cloudflare:workers` module, which only exists
 * inside the Workers runtime. The Node build never runs ChatRoomDO (chat.ts
 * replaces it), but functions/index.ts re-exports the class, so the import
 * has to resolve.
 */
export class DurableObject<Env = unknown> {
  constructor(
    protected ctx: unknown,
    protected env: Env,
  ) {}
}
