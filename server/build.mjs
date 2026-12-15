// Bundles the Node server (server/main.ts + functions/) into dist-server/server.mjs,
// and the maintenance commands (server/cli.ts) into dist-server/cli.mjs.
import { build } from 'esbuild'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))

await build({
  entryPoints: { server: path.join(here, 'main.ts'), cli: path.join(here, 'cli.ts') },
  outdir: path.join(here, '..', 'dist-server'),
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  // Native module: installed in the runtime image instead of bundled.
  external: ['better-sqlite3'],
  alias: { 'cloudflare:workers': path.join(here, 'cloudflare-workers-stub.ts') },
  banner: {
    // Some bundled CommonJS dependencies use require/__filename/__dirname; give ESM output those.
    js: [
      "import { createRequire as __cr } from 'node:module';",
      "import { fileURLToPath as __fu } from 'node:url';",
      "import { dirname as __dn } from 'node:path';",
      'const require = __cr(import.meta.url);',
      'const __filename = __fu(import.meta.url);',
      'const __dirname = __dn(__filename);',
    ].join(' '),
  },
  logLevel: 'info',
})
