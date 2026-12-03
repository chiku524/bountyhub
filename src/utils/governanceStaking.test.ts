import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { Miniflare } from 'miniflare'
import { eq } from 'drizzle-orm'
import { createDb, type Db } from './db'
import { GovernanceService, STAKING_DAY_MS, stakingPayout } from './governance'
import { governanceStakes, governanceRewards, virtualWallets } from '../../drizzle/schema'

const at = (ms: number) => new Date(Math.floor(ms / 1000) * 1000)

describe('stakingPayout', () => {
  const stakedAt = at(Date.UTC(2026, 0, 1))
  it('pays whole days only and carries the partial day over', () => {
    const now = new Date(stakedAt.getTime() + 2.5 * STAKING_DAY_MS)
    const p = stakingPayout({ amount: 1000, stakedAt, lastRewardAt: null }, now, 0.001)
    expect(p.days).toBe(2)
    expect(p.amount).toBeCloseTo(2)
    expect(p.nextRewardAt.getTime()).toBe(stakedAt.getTime() + 2 * STAKING_DAY_MS)
  })
  it('counts from the last payout when there is one', () => {
    const lastRewardAt = new Date(stakedAt.getTime() + 5 * STAKING_DAY_MS)
    const now = new Date(lastRewardAt.getTime() + 23 * 60 * 60 * 1000)
    expect(stakingPayout({ amount: 1000, stakedAt, lastRewardAt }, now, 0.001)).toMatchObject({ days: 0, amount: 0 })
  })
  it('pays nothing on an empty stake', () => {
    const now = new Date(stakedAt.getTime() + 3 * STAKING_DAY_MS)
    expect(stakingPayout({ amount: 0, stakedAt, lastRewardAt: null }, now, 0.001).amount).toBe(0)
  })
})

describe('staking payouts against a database', () => {
  let mf: Miniflare
  let db: Db
  const RATE = 0.001

  beforeAll(async () => {
    mf = new Miniflare({ modules: true, script: 'export default {}', d1Databases: ['DB'] })
    const d1 = await mf.getD1Database('DB')
    const dir = path.resolve(__dirname, '../../drizzle/migrations')
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      const statements = fs
        .readFileSync(path.join(dir, file), 'utf8')
        .split('--> statement-breakpoint')
        .flatMap((s) => s.split(/;\s*\n/))
        .map((s) => s.trim())
        .filter((s) => s && !/^--[^\n]*$/.test(s))
      for (const st of statements) {
        try {
          await d1.prepare(st).run()
        } catch {
          // A few data-only migrations don't apply to an empty database; the schema is what matters here.
        }
      }
    }
    db = createDb(d1)
  }, 60_000)

  afterAll(async () => {
    vi.restoreAllMocks()
    await mf?.dispose()
  })

  beforeEach(async () => {
    vi.spyOn(GovernanceService, 'getUserStakingRewardRate').mockResolvedValue({
      baseRate: RATE, activityBonus: 0, treasuryBonus: 0, participationPenalty: 0, governanceBonus: 0, totalRate: RATE, maxRate: RATE,
    })
    const d1 = await mf.getD1Database('DB')
    for (const t of ['governance_rewards', 'governance_stakes', 'transparency_logs', 'governance_activity', 'virtual_wallets', 'users']) {
      await d1.prepare(`DELETE FROM ${t}`).run()
    }
  })

  async function seedStaker(id: string, balance: number, stake: number, stakedAt: Date) {
    const d1 = await mf.getD1Database('DB')
    await d1.prepare('INSERT INTO users (id, email, username, password) VALUES (?, ?, ?, ?)').bind(id, `${id}@x.test`, id, 'x').run()
    await db.insert(virtualWallets).values({ id: `w-${id}`, userId: id, balance, createdAt: stakedAt, updatedAt: stakedAt })
    await db.insert(governanceStakes).values({
      id: `s-${id}`, userId: id, amount: stake, stakedAt, totalRewardsEarned: 0, isActive: true, createdAt: stakedAt, updatedAt: stakedAt,
    })
  }

  const wallet = async (id: string) => (await db.select().from(virtualWallets).where(eq(virtualWallets.userId, id)))[0]!
  const stake = async (id: string) => (await db.select().from(governanceStakes).where(eq(governanceStakes.userId, id)))[0]!

  it('pays each whole day once, even when runs overlap', async () => {
    const stakedAt = at(Date.now() - 3.5 * STAKING_DAY_MS)
    await seedStaker('alice', 0, 1000, stakedAt)

    const runs = await Promise.all([1, 2, 3].map(() => GovernanceService.distributeStakingRewards(db)))
    expect(runs.reduce((sum, r) => sum + r.totalDistributed, 0)).toBeCloseTo(3)
    expect((await wallet('alice')).balance).toBeCloseTo(3)
    expect((await stake('alice')).lastRewardAt?.getTime()).toBe(stakedAt.getTime() + 3 * STAKING_DAY_MS)
    expect((await stake('alice')).totalRewardsEarned).toBeCloseTo(3)
    expect(await db.select().from(governanceRewards)).toHaveLength(1)

    const again = await GovernanceService.distributeStakingRewards(db)
    expect(again.totalDistributed).toBe(0)
    expect((await wallet('alice')).balance).toBeCloseTo(3)
  })

  it('pays out earned days before a top-up, so new BBUX only earns from now', async () => {
    await seedStaker('bob', 1_000_000, 10, at(Date.now() - 2.9 * STAKING_DAY_MS))

    const before = Date.now()
    expect(await GovernanceService.stakeForGovernance(db, 'bob', 1_000_000)).toEqual({ success: true })
    const s = await stake('bob')
    expect(s.amount).toBe(1_000_010)
    expect(s.lastRewardAt!.getTime()).toBeGreaterThanOrEqual(at(before).getTime())
    // 2 days on the old 10 BBUX, nothing on the top-up
    expect((await wallet('bob')).balance).toBeCloseTo(2 * 10 * RATE)

    expect((await GovernanceService.distributeStakingRewards(db)).totalDistributed).toBe(0)
  })

  it('refuses a stake bigger than the wallet without touching the stake', async () => {
    await seedStaker('carol', 5, 10, at(Date.now()))
    expect(await GovernanceService.stakeForGovernance(db, 'carol', 6)).toMatchObject({ success: false })
    expect((await stake('carol')).amount).toBe(10)
    expect((await wallet('carol')).balance).toBe(5)
  })

  it('refuses to unstake more than is staked', async () => {
    await seedStaker('dan', 0, 10, at(Date.now()))
    expect(await GovernanceService.unstakeFromGovernance(db, 'dan', 11)).toMatchObject({ success: false })
    expect(await GovernanceService.unstakeFromGovernance(db, 'dan', 4)).toEqual({ success: true })
    expect((await stake('dan')).amount).toBe(6)
    expect((await wallet('dan')).balance).toBe(4)
  })
})
