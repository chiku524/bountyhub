/**
 * Minimal stand-in for the Workers AI binding, backed by a local Ollama server.
 *
 * The in-app Guide calls `env.AI.run(model, { messages, max_tokens, temperature })`
 * with a Cloudflare model name. Here the model comes from OLLAMA_MODEL instead,
 * and the reply is returned as `{ response }`, the shape Workers AI uses.
 */
type Message = { role: string; content: string }

export class OllamaAI {
  constructor(
    private readonly baseUrl: string,
    private readonly model: string,
    private readonly timeoutMs = 60_000,
  ) {}

  async run(
    _cfModel: string,
    input: { messages?: Message[]; prompt?: string; max_tokens?: number; temperature?: number },
  ): Promise<{ response: string }> {
    const messages = input.messages ?? [{ role: 'user', content: input.prompt ?? '' }]
    const res = await fetch(`${this.baseUrl.replace(/\/+$/, '')}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(this.timeoutMs),
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: false,
        options: {
          ...(input.max_tokens ? { num_predict: input.max_tokens } : {}),
          ...(input.temperature !== undefined ? { temperature: input.temperature } : {}),
        },
      }),
    })
    if (!res.ok) throw new Error(`Ollama returned ${res.status}: ${await res.text()}`)
    const data = (await res.json()) as { message?: { content?: string } }
    return { response: data.message?.content ?? '' }
  }
}
