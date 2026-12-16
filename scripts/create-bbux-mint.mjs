#!/usr/bin/env node
/**
 * Creates the BBUX token on Solana as a Token-2022 mint with on-chain metadata
 * (name, symbol, URI), then mints the full supply to the platform wallet.
 *
 * The platform wallet pays the fees and holds the mint authority and the metadata
 * update authority. No freeze authority is set.
 *
 * Usage (from the repository root):
 *   node scripts/create-bbux-mint.mjs --dry-run            # check the key, balance and plan; sends nothing
 *   node scripts/create-bbux-mint.mjs --confirm            # create the mint on mainnet
 *
 * Options:
 *   --env <file>        env file holding SOLANA_WALLET_PRIVATE_KEY (default: selfhost/.env)
 *   --rpc <url>         RPC endpoint (default: SOLANA_RPC_URL from the env file, else mainnet-beta)
 *   --supply <n>        whole tokens to mint (default: 1000000000)
 *   --decimals <n>      decimals (default: 9)
 *   --uri <url>         metadata JSON URL (default: https://bountyhub.tech/bbux-metadata.json)
 *   --revoke-mint       revoke the mint authority afterwards, fixing the supply forever
 *
 * The private key is read from the env file and never printed. The new mint address
 * is written to bounty-bucks-info.json and to selfhost/data/bbux-mint-result.json.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction, LAMPORTS_PER_SOL } from '@solana/web3.js'
import {
  TOKEN_2022_PROGRAM_ID, ExtensionType, getMintLen, LENGTH_SIZE, TYPE_SIZE,
  createInitializeMetadataPointerInstruction, createInitializeMintInstruction,
  getAssociatedTokenAddressSync, createAssociatedTokenAccountIdempotentInstruction,
  createMintToCheckedInstruction, createSetAuthorityInstruction, AuthorityType,
} from '@solana/spl-token'
import { createInitializeInstruction, pack } from '@solana/spl-token-metadata'
import bs58 from 'bs58'

/** Builds the single transaction that creates, describes and mints BBUX. Exported for tests. */
export function buildCreateMintTransaction({ payer, mint, ata, rent, decimals, supply, name, symbol, uri, revokeMint }) {
  const mintLen = getMintLen([ExtensionType.MetadataPointer])
  const tx = new Transaction().add(
    SystemProgram.createAccount({ fromPubkey: payer, newAccountPubkey: mint, space: mintLen, lamports: rent, programId: TOKEN_2022_PROGRAM_ID }),
    createInitializeMetadataPointerInstruction(mint, payer, mint, TOKEN_2022_PROGRAM_ID),
    createInitializeMintInstruction(mint, decimals, payer, null, TOKEN_2022_PROGRAM_ID),
    createInitializeInstruction({ programId: TOKEN_2022_PROGRAM_ID, metadata: mint, updateAuthority: payer, mint, mintAuthority: payer, name, symbol, uri }),
    createAssociatedTokenAccountIdempotentInstruction(payer, ata, payer, mint, TOKEN_2022_PROGRAM_ID),
    createMintToCheckedInstruction(mint, ata, payer, supply * 10n ** BigInt(decimals), decimals, [], TOKEN_2022_PROGRAM_ID),
  )
  if (revokeMint) tx.add(createSetAuthorityInstruction(mint, payer, AuthorityType.MintTokens, null, [], TOKEN_2022_PROGRAM_ID))
  return tx
}

export function metadataSpace(mint, name, symbol, uri) {
  return getMintLen([ExtensionType.MetadataPointer]) + TYPE_SIZE + LENGTH_SIZE + pack({ mint, name, symbol, uri, additionalMetadata: [] }).length
}

async function main() {
  const args = process.argv.slice(2)
  const flag = (name) => args.includes(`--${name}`)
  const opt = (name, fallback) => {
    const i = args.indexOf(`--${name}`)
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback
  }

  function readEnv(file) {
    const out = {}
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
    return out
  }

  function decodeSecret(value) {
    const v = (value || '').trim()
    if (!v) throw new Error('SOLANA_WALLET_PRIVATE_KEY is empty')
    let bytes
    if (v.startsWith('[')) bytes = Uint8Array.from(JSON.parse(v))
    else {
      try { bytes = bs58.decode(v) } catch { bytes = new Uint8Array(Buffer.from(v, 'base64')) }
      if (bytes.length !== 64) bytes = new Uint8Array(Buffer.from(v, 'base64'))
    }
    if (bytes.length !== 64) throw new Error(`Private key decodes to ${bytes.length} bytes, expected 64`)
    return Keypair.fromSecretKey(bytes)
  }

  const root = process.cwd()
  const envFile = path.resolve(root, opt('env', 'selfhost/.env'))
  const env = readEnv(envFile)
  const rpc = opt('rpc', env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com')
  const supply = BigInt(opt('supply', '1000000000'))
  const decimals = Number(opt('decimals', '9'))
  const uri = opt('uri', 'https://bountyhub.tech/bbux-metadata.json')
  const name = 'BountyBucks'
  const symbol = 'BBUX'

  const payer = decodeSecret(env.SOLANA_WALLET_PRIVATE_KEY)
  const connection = new Connection(rpc, 'confirmed')
  const balance = await connection.getBalance(payer.publicKey)

  const mint = Keypair.generate()
  const rent = await connection.getMinimumBalanceForRentExemption(metadataSpace(mint.publicKey, name, symbol, uri))
  const ata = getAssociatedTokenAddressSync(mint.publicKey, payer.publicKey, false, TOKEN_2022_PROGRAM_ID)
  const ataRent = await connection.getMinimumBalanceForRentExemption(170)
  const needed = rent + ataRent + 20_000

  console.log(`RPC:              ${rpc.replace(/api-key=[^&]+/, 'api-key=***')}`)
  console.log(`Platform wallet:  ${payer.publicKey.toBase58()}`)
  console.log(`SOL balance:      ${balance / LAMPORTS_PER_SOL}`)
  console.log(`Estimated cost:   ${needed / LAMPORTS_PER_SOL} SOL`)
  console.log(`Token:            ${name} (${symbol}), ${decimals} decimals, supply ${supply.toLocaleString('en-US')}`)
  console.log(`Metadata URI:     ${uri}`)
  console.log(`Mint authority:   ${flag('revoke-mint') ? 'revoked after minting (fixed supply)' : 'kept by the platform wallet'}`)

  if (balance < needed) {
    console.error(`\nNot enough SOL: send at least ${(needed - balance) / LAMPORTS_PER_SOL} SOL to ${payer.publicKey.toBase58()}.`)
    process.exitCode = 1
    return
  }
  if (!flag('confirm')) {
    console.log('\nDry run only. Re-run with --confirm to create the mint.')
    return
  }

  const tx = buildCreateMintTransaction({ payer: payer.publicKey, mint: mint.publicKey, ata, rent, decimals, supply, name, symbol, uri, revokeMint: flag('revoke-mint') })
  const signature = await sendAndConfirmTransaction(connection, tx, [payer, mint])

  const result = {
    mint: mint.publicKey.toBase58(), tokenProgram: TOKEN_2022_PROGRAM_ID.toBase58(), decimals,
    supply: supply.toString(), platformWallet: payer.publicKey.toBase58(), platformTokenAccount: ata.toBase58(),
    mintAuthorityRevoked: flag('revoke-mint'), signature, createdAt: new Date().toISOString(),
  }
  const infoPath = path.join(root, 'bounty-bucks-info.json')
  const info = JSON.parse(fs.readFileSync(infoPath, 'utf8'))
  info.mint = result.mint
  info.tokenProgram = result.tokenProgram
  fs.writeFileSync(infoPath, JSON.stringify(info, null, 2) + '\n')
  const outDir = path.join(root, 'selfhost', 'data')
  fs.mkdirSync(outDir, { recursive: true })
  fs.writeFileSync(path.join(outDir, 'bbux-mint-result.json'), JSON.stringify(result, null, 2) + '\n')

  console.log(`\nCreated BBUX mint ${result.mint}`)
  console.log(`Transaction: https://solscan.io/tx/${signature}`)
  console.log('bounty-bucks-info.json now points at the new mint.')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error(err instanceof Error ? err.message : err); process.exit(1) })
}
