# Self-hosting the BountyHub API

The API can run on your own computer with Docker instead of on Cloudflare Workers.
It is the same Hono app (`functions/`), started by a small Node server (`server/`)
that swaps each Cloudflare service for a local one:

| On Cloudflare | Self-hosted | Where it lives |
|---|---|---|
| Workers runtime | Node 22 + `@hono/node-server` | `server/main.ts` |
| D1 (`DB`) | SQLite file through a D1-compatible wrapper, so Drizzle and route code are unchanged | `selfhost/data/bountyhub.sqlite` |
| KV (`CACHE`) | Small SQLite key/value file (stats cache, rate limits) | `selfhost/data/kv.sqlite` |
| R2 (`MEDIA_BUCKET`) | Files on disk | `selfhost/data/media/` |
| Workers AI (`AI`) | Ollama running `llama3.2:3b` (the same model) | `ollama` container |
| Durable Object chat rooms | WebSocket rooms inside the Node process | `server/chat.ts` |
| Cron Trigger (hourly) | Timer that calls the same `scheduled()` handler, plus one run at startup | `server/main.ts` |
| Point-in-time recovery | Nightly SQLite backups, 14 kept | `selfhost/data/backups/` |

The public reaches the API through **Cloudflare Tunnel**. The tunnel is free, needs no
open router ports, keeps your home IP address hidden, and keeps the WAF and rate-limit
rules on bountyhub.tech in front of the API. The frontend stays on Cloudflare Pages.

## What you need

- Docker: Docker Desktop on Windows or macOS (on Windows, use the WSL2 backend), or
  Docker Engine on Linux.
- About 6 GB of free RAM for the Guide model (llama3.2:3b) plus the API. An NVIDIA GPU is
  optional but makes Guide replies much faster: start with `npm run selfhost:up:gpu`
  instead of `npm run selfhost:up`.
- Node 22 and this repo on the PC, for exporting the D1 database with Wrangler.
- The original values of the Worker's secrets. Cloudflare cannot show secrets again
  after they are set, so find them in your password manager or wherever you kept them.
  `SESSION_SECRET` and `TOKEN_ENCRYPTION_KEY` **must** be the same values. Otherwise
  everyone is logged out and stored GitHub tokens can no longer be decrypted.

## 1. Create the tunnel (don't route it yet)

1. In the Cloudflare dashboard, open **Zero Trust > Networks > Tunnels > Create a tunnel**.
   Choose **Cloudflared** and name it `bountyhub`.
2. On the install step, copy the token from the `cloudflared ... run --token <TOKEN>`
   command. You only need the token, not the install.
3. Skip adding a public hostname for now. `api.bountyhub.tech` is still attached to the
   Worker, and you'll move it in step 5.

## 2. Configure

```bash
cp selfhost/.env.example selfhost/.env
```

Fill in `TUNNEL_TOKEN` and every secret in `selfhost/.env`. The public settings are
already copied from `wrangler.workers.toml`. The file is gitignored.

## 3. Copy the database from D1

```bash
mkdir -p selfhost/data
npx wrangler d1 export bountyhub-db --remote --config wrangler.workers.toml \
  --output selfhost/data/bountyhub-d1.sql
docker compose -f selfhost/docker-compose.yml build api
docker compose -f selfhost/docker-compose.yml run --rm --no-deps api \
  node dist-server/cli.mjs import /data/bountyhub-d1.sql
```

The import prints row counts for the main tables, then applies any migrations that are
newer than the export. The R2 media bucket is currently empty, so there is nothing to copy
there. Profile pictures and attachments still on Cloudinary keep working as they are.

## 4. Start it and test locally

```bash
npm run selfhost:up        # docker compose up -d --build
npm run selfhost:logs      # follow the API logs
curl http://localhost:8787/          # {"status":"healthy",...}
curl http://localhost:8787/api/stats
```

The first start downloads the Guide model (about 2 GB) in the `ollama-pull` container.
To try the site against your PC before switching, run the frontend locally with
`VITE_API_URL=http://localhost:8787 npm run dev`.

## 5. Switch api.bountyhub.tech to your PC

Pick a quiet moment. Logins and posts made on the Worker after the export in step 3
would otherwise be lost, so the final export happens here.

1. Take a fresh copy of the data:
   ```bash
   npx wrangler d1 export bountyhub-db --remote --config wrangler.workers.toml \
     --output selfhost/data/bountyhub-d1.sql
   docker compose -f selfhost/docker-compose.yml stop api
   docker compose -f selfhost/docker-compose.yml run --rm --no-deps api \
     node dist-server/cli.mjs import /data/bountyhub-d1.sql --force
   docker compose -f selfhost/docker-compose.yml start api
   ```
2. **Stop the Worker's cron.** Otherwise it keeps running the hourly jobs against the old
   D1 copy, which would send duplicate email digests. Go to Workers & Pages >
   bountyhub-api > Settings > Trigger events and delete the `0 * * * *` cron.
3. **Move the hostname.** In Workers & Pages > bountyhub-api > Settings > Domains & Routes,
   remove `api.bountyhub.tech`. Then in the tunnel's **Public Hostname** tab, add
   `api.bountyhub.tech` with service **HTTP** and URL `api:8787`.
4. Check that `https://api.bountyhub.tech/` answers, log in on bountyhub.tech, open chat,
   and ask the Guide a question.

**Rolling back:** remove the tunnel's public hostname and add `api.bountyhub.tech` back as
a custom domain on the Worker. Anything written while the PC was serving exists only in
`selfhost/data/bountyhub.sqlite`, so to keep it, load that data back into D1 with
`wrangler d1 execute bountyhub-db --remote --file=<dump.sql>`.

## Running it day to day

- **Keep the PC awake.** The API is down whenever the PC sleeps, restarts or loses
  internet. Turn off sleep, and on Windows set Docker Desktop to start when you sign in.
  The containers restart by themselves (`restart: unless-stopped`).
- **Backups.** A copy is written to `selfhost/data/backups/` every night at 03:00 UTC.
  Copy that folder off the PC regularly, for example to a cloud drive or another disk.
  To take a backup on demand:
  `docker compose -f selfhost/docker-compose.yml exec api node dist-server/cli.mjs backup`.
- **Updates.** Run `git pull`, then `npm run selfhost:up`. New migrations apply on start.
- **Secrets.** `selfhost/.env` holds the Solana wallet's private key. Keep the PC's
  account protected, and don't share or sync that file.
- **Ports.** The API is published only on `127.0.0.1:8787`. Don't forward it on your
  router. The tunnel is the only public way in.

## Developing

```bash
npm run build:server       # bundles server/ + functions/ into dist-server/
DATA_DIR=./selfhost/data npm run start:server
npm run typecheck:server
```

The Worker build (`npm run deploy:api`) is unchanged, so the code can still be deployed
to Cloudflare.
