import { and, eq, lte, sql, gte } from 'drizzle-orm'
import { createDb } from '../../src/utils/db'
import {
  bounties,
  governanceTreasury,
  posts,
  refundRequests,
  refundRequestVotes,
  virtualWallets,
} from '../../drizzle/schema'
import { createSystemNotification } from '../../src/utils/notifications'
import { GovernanceService } from '../../src/utils/governance'
import { refundToAsker } from './expireBounties'

type Db = ReturnType<typeof createDb>

/** How long the community has to vote on a refund request. */
export const REFUND_VOTING_PERIOD_MS = 48 * 60 * 60 * 1000

/** Share of the bounty paid to the voters who sided with the outcome, out of the governance treasury. */
export const REFUND_VOTER_POOL_RATE = 0.02

export type RefundOutcome = 'APPROVED' | 'REJECTED'

/**
 * Decides a refund request once enough people have voted: the majority wins, and a tie keeps it
 * open so the next vote breaks it.
 */
export function decideRefundOutcome(approveVotes: number, rejectVotes: number, requiredVotes: number): RefundOutcome | null {
  if (approveVotes + rejectVotes < requiredVotes) return null
  if (approveVotes > rejectVotes) return 'APPROVED'
  if (rejectVotes > approveVotes) return 'REJECTED'
  return null
}

/**
 * Splits the voter pool (2% of the bounty, never more than the treasury holds) equally between
 * the voters on the winning side. Shares are rounded down to 6 decimals so the treasury is never
 * debited more than it pays out.
 */
export function refundVoterRewards(bountyAmount: number, treasuryBalance: number, winnerCount: number): { pool: number; share: number } {
  if (!(winnerCount > 0) || !(bountyAmount > 0) || !(treasuryBalance > 0)) return { pool: 0, share: 0 }
  const available = Math.min(bountyAmount * REFUND_VOTER_POOL_RATE, treasuryBalance)
  const share = Math.floor((available / winnerCount) * 1e6) / 1e6
  if (!(share > 0)) return { pool: 0, share: 0 }
  return { pool: Math.round(share * winnerCount * 1e6) / 1e6, share }
}

/**
 * Pays the voters who sided with the outcome out of the governance treasury. The treasury is
 * debited first, with a balance guard, so two resolutions can't spend the same BBUX.
 */
async function payWinningVoters(db: Db, requestId: string, bountyAmount: number, winningVote: boolean, now: Date) {
  // Only voters who still have a wallet can be paid, so they are the only ones counted in the split.
  const winners = await db
    .select({ voteId: refundRequestVotes.id, voterId: refundRequestVotes.voterId })
    .from(refundRequestVotes)
    .innerJoin(virtualWallets, eq(virtualWallets.userId, refundRequestVotes.voterId))
    .where(and(eq(refundRequestVotes.refundRequestId, requestId), eq(refundRequestVotes.vote, winningVote)))
  if (winners.length === 0) return { paid: 0, share: 0 }

  const [treasury] = await db.select().from(governanceTreasury).limit(1)
  if (!treasury) return { paid: 0, share: 0 }

  const { pool, share } = refundVoterRewards(bountyAmount, treasury.balance, winners.length)
  if (pool <= 0) return { paid: 0, share: 0 }

  const debited = await db
    .update(governanceTreasury)
    .set({
      balance: sql`${governanceTreasury.balance} - ${pool}`,
      totalDistributed: sql`${governanceTreasury.totalDistributed} + ${pool}`,
      lastDistributionAt: now,
      updatedAt: now,
    })
    .where(and(eq(governanceTreasury.id, treasury.id), gte(governanceTreasury.balance, pool)))
    .returning({ id: governanceTreasury.id })
  if (debited.length === 0) return { paid: 0, share: 0 }

  let paid = 0
  for (const winner of winners) {
    const reward = await GovernanceService.giveActivityReward(
      db,
      winner.voterId,
      share,
      'GOVERNANCE_PARTICIPATION',
      requestId,
      'refund_request'
    )
    if (!reward.success) {
      console.error('[refundRequests] voter reward failed', requestId, winner.voterId, reward.error)
      continue
    }
    await db.update(refundRequestVotes).set({ rewardAmount: share }).where(eq(refundRequestVotes.id, winner.voteId))
    paid++
  }

  // Put back whatever couldn't be paid (a wallet deleted mid-way), so the treasury stays exact.
  const unpaid = Math.round((winners.length - paid) * share * 1e6) / 1e6
  if (unpaid > 0) {
    await db
      .update(governanceTreasury)
      .set({
        balance: sql`${governanceTreasury.balance} + ${unpaid}`,
        totalDistributed: sql`${governanceTreasury.totalDistributed} - ${unpaid}`,
        updatedAt: now,
      })
      .where(eq(governanceTreasury.id, treasury.id))
  }
  return { paid, share }
}

/**
 * Closes a pending refund request with the community's decision. Approval returns the bounty to
 * the asker (if it hasn't been paid out in the meantime). Either way, the voters on the winning
 * side split the voter pool. Safe to call twice: only the call that flips PENDING does anything.
 */
export async function resolveRefundRequest(db: Db, requestId: string, outcome: RefundOutcome, now: Date = new Date()) {
  const claimed = await db
    .update(refundRequests)
    .set({ status: outcome })
    .where(and(eq(refundRequests.id, requestId), eq(refundRequests.status, 'PENDING')))
    .returning({ id: refundRequests.id, bountyId: refundRequests.bountyId, requesterId: refundRequests.requesterId })
  if (claimed.length === 0) return null
  const request = claimed[0]

  const [bounty] = await db
    .select({
      id: bounties.id,
      amount: bounties.amount,
      status: bounties.status,
      postId: bounties.postId,
      authorId: posts.authorId,
      title: posts.title,
    })
    .from(bounties)
    .innerJoin(posts, eq(bounties.postId, posts.id))
    .where(eq(bounties.id, request.bountyId))
    .limit(1)
  if (!bounty) return { outcome, refunded: false, votersPaid: 0, share: 0 }

  let refunded = false
  if (outcome === 'APPROVED' && (bounty.status === 'ACTIVE' || bounty.status === 'EXPIRED')) {
    refunded = await refundToAsker(db, bounty, bounty.status, 'Refund approved by community vote', now)
  }

  const { paid, share } = await payWinningVoters(db, requestId, bounty.amount, outcome === 'APPROVED', now)

  try {
    const message =
      outcome === 'APPROVED'
        ? refunded
          ? `The community approved your refund request on "${bounty.title}", so ${bounty.amount} BBUX was returned to your wallet.`
          : `The community approved your refund request on "${bounty.title}", but the bounty had already been paid out, so nothing was returned.`
        : `The community rejected your refund request on "${bounty.title}". The bounty stays open for answers.`
    await createSystemNotification(db, request.requesterId, `Refund request ${outcome === 'APPROVED' ? 'approved' : 'rejected'}`, message, `/posts/${bounty.postId}`)

    if (paid > 0) {
      const winners = await db
        .select({ voterId: refundRequestVotes.voterId })
        .from(refundRequestVotes)
        .where(and(eq(refundRequestVotes.refundRequestId, requestId), gte(refundRequestVotes.rewardAmount, share)))
      for (const w of winners) {
        await createSystemNotification(
          db,
          w.voterId,
          'Refund vote reward',
          `You voted with the community on a refund request for "${bounty.title}" and earned ${share} BBUX.`,
          '/refund-requests'
        )
      }
    }
  } catch (err) {
    console.error('[refundRequests] notification failed', requestId, err)
  }

  return { outcome, refunded, votersPaid: paid, share }
}

/** Closes pending refund requests whose voting period ended without a decision. Nobody is paid. */
export async function expireRefundRequests(dbBinding: D1Database, now: Date = new Date()): Promise<{ expired: number }> {
  const db = createDb(dbBinding)
  const expired = await db
    .update(refundRequests)
    .set({ status: 'EXPIRED' })
    .where(and(eq(refundRequests.status, 'PENDING'), lte(refundRequests.expiresAt, now)))
    .returning({ id: refundRequests.id, requesterId: refundRequests.requesterId })

  for (const r of expired) {
    try {
      await createSystemNotification(
        db,
        r.requesterId,
        'Refund request expired',
        'Your refund request closed without enough votes to decide it, so the bounty continues as normal.',
        '/refund-requests'
      )
    } catch (err) {
      console.error('[refundRequests] notification failed', r.id, err)
    }
  }
  return { expired: expired.length }
}
