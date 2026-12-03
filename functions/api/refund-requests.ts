import { Hono } from 'hono'
import { createDb } from '../../src/utils/db'
import { getUserIdFromSession } from '../../src/utils/auth'
import { refundRequests, refundRequestVotes, bounties, posts, users, answers } from '../../drizzle/schema'
import { eq, desc, and, count, sql } from 'drizzle-orm'
import { REFUND_VOTING_PERIOD_MS, decideRefundOutcome, resolveRefundRequest } from '../utils/refundRequests'

interface Env {
  DB: any
}

const app = new Hono<{ Bindings: Env }>()

// Get all refund requests
app.get(async (c) => {
  const sessionId = c.get('sessionId')
  
  if (!sessionId) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  const db = createDb(c.env.DB)
  
  try {
    const userId = await getUserIdFromSession(sessionId, db)
    
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401)
    }

    // Get all refund requests with related data
    const allRefundRequests = await db.select({
      id: refundRequests.id,
      bountyId: refundRequests.bountyId,
      requesterId: refundRequests.requesterId,
      reason: refundRequests.reason,
      status: refundRequests.status,
      communityVotes: refundRequests.communityVotes,
      requiredVotes: refundRequests.requiredVotes,
      createdAt: refundRequests.createdAt,
      expiresAt: refundRequests.expiresAt,
      // Related data
      bountyAmount: bounties.amount,
      postTitle: posts.title,
      requesterUsername: users.username,
    })
    .from(refundRequests)
    .leftJoin(bounties, eq(refundRequests.bountyId, bounties.id))
    .leftJoin(posts, eq(bounties.postId, posts.id))
    .leftJoin(users, eq(refundRequests.requesterId, users.id))
    .orderBy(desc(refundRequests.createdAt))

    return c.json(allRefundRequests)
  } catch (error) {
    console.error('Error fetching refund requests:', error)
    return c.json({ error: 'Failed to fetch refund requests' }, 500)
  }
})

// Ask the community to refund a bounty. Only the asker can, while the bounty is still open or in its
// accept window, once it has answers (without answers, deleting the post or letting it expire
// already returns the bounty) and none of them has been accepted.
app.post('/', async (c) => {
  const sessionId = c.get('sessionId')
  if (!sessionId) return c.json({ error: 'Unauthorized' }, 401)

  const db = createDb(c.env.DB)
  try {
    const userId = await getUserIdFromSession(sessionId, db)
    if (!userId) return c.json({ error: 'Unauthorized' }, 401)

    const body = await c.req.json().catch(() => ({}))
    const postId = typeof body.postId === 'string' ? body.postId : ''
    const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
    if (!postId) return c.json({ error: 'postId is required' }, 400)
    if (reason.length < 20) return c.json({ error: 'Please explain the refund in at least 20 characters' }, 400)
    if (reason.length > 2000) return c.json({ error: 'Reason is too long (2000 characters max)' }, 400)

    const [row] = await db
      .select({ bountyId: bounties.id, bountyStatus: bounties.status, authorId: posts.authorId })
      .from(bounties)
      .innerJoin(posts, eq(bounties.postId, posts.id))
      .where(eq(bounties.postId, postId))
      .limit(1)
    if (!row) return c.json({ error: 'This post has no bounty' }, 404)
    if (row.authorId !== userId) return c.json({ error: 'Only the asker can request a refund' }, 403)
    if (row.bountyStatus !== 'ACTIVE' && row.bountyStatus !== 'EXPIRED') {
      return c.json({ error: 'This bounty has already been paid out or returned' }, 400)
    }

    const [{ total, accepted }] = await db
      .select({ total: count(), accepted: sql<number>`coalesce(sum(case when ${answers.isAccepted} then 1 else 0 end), 0)` })
      .from(answers)
      .where(eq(answers.postId, postId))
    if (total === 0) {
      return c.json({ error: 'No answers yet. Deleting the post returns the bounty without a vote.' }, 400)
    }
    if (Number(accepted) > 0) return c.json({ error: 'An answer has already been accepted' }, 400)

    const existing = await db
      .select({ id: refundRequests.id, status: refundRequests.status })
      .from(refundRequests)
      .where(eq(refundRequests.bountyId, row.bountyId))
    if (existing.some((r) => r.status === 'PENDING')) {
      return c.json({ error: 'A refund request for this bounty is already open' }, 400)
    }
    if (existing.some((r) => r.status === 'REJECTED')) {
      return c.json({ error: 'The community already rejected a refund for this bounty' }, 400)
    }

    const now = new Date()
    const id = crypto.randomUUID()
    await db.insert(refundRequests).values({
      id,
      bountyId: row.bountyId,
      requesterId: userId,
      reason,
      status: 'PENDING',
      createdAt: now,
      expiresAt: new Date(now.getTime() + REFUND_VOTING_PERIOD_MS),
    })
    return c.json({ success: true, id }, 201)
  } catch (error) {
    console.error('Error creating refund request:', error)
    return c.json({ error: 'Failed to create refund request' }, 500)
  }
})

// Vote on a refund request
app.post('/:id/vote', async (c) => {
  const sessionId = c.get('sessionId')
  
  if (!sessionId) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  const db = createDb(c.env.DB)
  
  try {
    const userId = await getUserIdFromSession(sessionId, db)
    
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401)
    }

    const refundRequestId = c.req.param('id')
    const { vote, reason } = await c.req.json()
    if (vote !== 'approve' && vote !== 'reject') {
      return c.json({ error: 'vote must be "approve" or "reject"' }, 400)
    }
    const voteReason = typeof reason === 'string' ? reason.trim() : ''
    if (voteReason.length < 20) {
      return c.json({ error: 'Please give at least 20 characters of reasoning for your vote' }, 400)
    }

    const [request] = await db
      .select({
        id: refundRequests.id,
        status: refundRequests.status,
        expiresAt: refundRequests.expiresAt,
        requiredVotes: refundRequests.requiredVotes,
        requesterId: refundRequests.requesterId,
        postId: bounties.postId,
      })
      .from(refundRequests)
      .innerJoin(bounties, eq(refundRequests.bountyId, bounties.id))
      .where(eq(refundRequests.id, refundRequestId))
      .limit(1)

    if (!request) {
      return c.json({ error: 'Refund request not found' }, 404)
    }
    if (request.status !== 'PENDING') {
      return c.json({ error: 'Refund request is no longer active' }, 400)
    }
    if (new Date() > new Date(request.expiresAt)) {
      return c.json({ error: 'Refund request has expired' }, 400)
    }

    // The asker and anyone who answered the post have a stake in the outcome, so they can't vote.
    if (request.requesterId === userId) {
      return c.json({ error: "You can't vote on your own refund request" }, 403)
    }
    const answered = await db
      .select({ id: answers.id })
      .from(answers)
      .where(and(eq(answers.postId, request.postId), eq(answers.authorId, userId)))
      .limit(1)
    if (answered.length > 0) {
      return c.json({ error: "You answered this post, so you can't vote on its refund" }, 403)
    }

    const existingVote = await db.select({ id: refundRequestVotes.id })
      .from(refundRequestVotes)
      .where(and(
        eq(refundRequestVotes.refundRequestId, refundRequestId),
        eq(refundRequestVotes.voterId, userId)
      ))
      .limit(1)
    if (existingVote.length > 0) {
      return c.json({ error: 'You have already voted on this refund request' }, 400)
    }

    try {
      await db.insert(refundRequestVotes).values({
        id: crypto.randomUUID(),
        refundRequestId,
        voterId: userId,
        vote: vote === 'approve',
        reason: voteReason,
        rewardAmount: 0, // Set when the request resolves, if this vote is on the winning side.
      })
    } catch (err) {
      // The unique (request, voter) index catches a double-submitted vote.
      if (String(err).includes('UNIQUE')) {
        return c.json({ error: 'You have already voted on this refund request' }, 400)
      }
      throw err
    }

    const [tally] = await db
      .select({
        total: count(),
        approve: sql<number>`coalesce(sum(case when ${refundRequestVotes.vote} then 1 else 0 end), 0)`,
      })
      .from(refundRequestVotes)
      .where(eq(refundRequestVotes.refundRequestId, refundRequestId))
    const approveVotes = Number(tally.approve)
    const rejectVotes = tally.total - approveVotes

    await db.update(refundRequests)
      .set({ communityVotes: tally.total })
      .where(eq(refundRequests.id, refundRequestId))

    const outcome = decideRefundOutcome(approveVotes, rejectVotes, request.requiredVotes)
    if (outcome) {
      const resolution = await resolveRefundRequest(db, refundRequestId, outcome)
      if (resolution) {
        const myVoteWon = (outcome === 'APPROVED') === (vote === 'approve')
        return c.json({ success: true, status: outcome, reward: myVoteWon ? resolution.share : 0 })
      }
    }

    return c.json({ success: true, status: 'PENDING' })
  } catch (error) {
    console.error('Error voting on refund request:', error)
    return c.json({ error: 'Failed to vote on refund request' }, 500)
  }
})

// Get votes for a specific refund request
app.get('/:id/votes', async (c) => {
  const sessionId = c.get('sessionId')
  
  if (!sessionId) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  const db = createDb(c.env.DB)
  
  try {
    const userId = await getUserIdFromSession(sessionId, db)
    
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401)
    }

    const refundRequestId = c.req.param('id')

    // Get all votes for this refund request
    const votes = await db.select({
      id: refundRequestVotes.id,
      voterId: refundRequestVotes.voterId,
      vote: refundRequestVotes.vote,
      reason: refundRequestVotes.reason,
      rewardAmount: refundRequestVotes.rewardAmount,
      createdAt: refundRequestVotes.createdAt,
      voterUsername: users.username,
    })
    .from(refundRequestVotes)
    .leftJoin(users, eq(refundRequestVotes.voterId, users.id))
    .where(eq(refundRequestVotes.refundRequestId, refundRequestId))
    .orderBy(desc(refundRequestVotes.createdAt))

    return c.json(votes)
  } catch (error) {
    console.error('Error fetching refund request votes:', error)
    return c.json({ error: 'Failed to fetch refund request votes' }, 500)
  }
})

export default app 