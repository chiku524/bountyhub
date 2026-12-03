import { Hono } from 'hono'
import { createDb } from '../../../../src/utils/db'
import { getUserIdFromSession } from '../../../../src/utils/auth'
import { bugSubmissions, bugSubmissionVerifications, bugBountyCampaigns, users, profiles } from '../../../../drizzle/schema'
import { eq, ne, desc, and, gte, sql } from 'drizzle-orm'
import { creditPayout, debitWallet, roundBbux } from '../../../utils/bugBountyEscrow'
import { canReadSubmission, getViewer } from '../../../utils/bugBountyAccess'

interface Env {
  DB: any
}

const app = new Hono<{ Bindings: Env }>()

/** Which review step a submission status belongs to in its history. */
function verificationStepFor(status: string): 'INITIAL_REVIEW' | 'VERIFICATION' | 'FINAL_REVIEW' {
  switch (status) {
    case 'SUBMITTED':
    case 'REVIEWING':
      return 'INITIAL_REVIEW'
    case 'RESOLVED':
    case 'AWARDED':
      return 'FINAL_REVIEW'
    default:
      return 'VERIFICATION'
  }
}

/** How a submission status change is recorded in its review history. */
function verificationStatusFor(status: string): 'PENDING' | 'IN_PROGRESS' | 'APPROVED' | 'REJECTED' {
  switch (status) {
    case 'SUBMITTED':
      return 'PENDING'
    case 'REVIEWING':
      return 'IN_PROGRESS'
    case 'REJECTED':
    case 'DUPLICATE':
      return 'REJECTED'
    default:
      return 'APPROVED'
  }
}

// GET single submission
app.get(async (c) => {
  const db = createDb(c.env.DB)
  const submissionId = c.req.param('id')
  
  if (!submissionId) {
    return c.json({ error: 'Submission ID is required' }, 400)
  }
  
  try {
    const submission = await db
      .select()
      .from(bugSubmissions)
      .where(eq(bugSubmissions.id, submissionId))
      .limit(1)

    if (!submission[0]) {
      return c.json({ error: 'Submission not found' }, 404)
    }

    const [campaign] = await db
      .select({
        id: bugBountyCampaigns.id,
        title: bugBountyCampaigns.title,
        ownerId: bugBountyCampaigns.ownerId,
        status: bugBountyCampaigns.status,
        minReward: bugBountyCampaigns.minReward,
        maxReward: bugBountyCampaigns.maxReward,
        remainingBudget: bugBountyCampaigns.remainingBudget,
        severityLevels: bugBountyCampaigns.severityLevels,
      })
      .from(bugBountyCampaigns)
      .where(eq(bugBountyCampaigns.id, submission[0].campaignId))
      .limit(1)

    // Reports can describe unpatched vulnerabilities, so only the campaign owner,
    // an admin and the reporter can open one.
    const viewer = await getViewer(c.get('sessionId'), db)
    if (!campaign || !canReadSubmission(viewer, campaign.ownerId, submission[0].submitterId)) {
      return c.json({ error: viewer ? 'Only the campaign owner and the reporter can view this submission' : 'Sign in to view this submission' }, viewer ? 403 : 401)
    }

    const [submitter] = await db
      .select({ id: users.id, username: users.username, avatarUrl: profiles.profilePicture })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(users.id, submission[0].submitterId))
      .limit(1)

    // Get verification history
    const verifications = await db
      .select()
      .from(bugSubmissionVerifications)
      .where(eq(bugSubmissionVerifications.submissionId, submissionId))
      .orderBy(desc(bugSubmissionVerifications.createdAt))

    return c.json({
      ...submission[0],
      submitter: submitter ?? null,
      campaign,
      verifications,
      canReview: Boolean(viewer && (viewer.isAdmin || viewer.id === campaign.ownerId)),
    })
  } catch (error) {
    console.error('Error fetching submission:', error)
    return c.json({ error: 'Failed to fetch submission' }, 500)
  }
})

// PUT update submission (for verification, status changes)
app.put(async (c) => {
  const db = createDb(c.env.DB)
  const submissionId = c.req.param('id')
  
  if (!submissionId) {
    return c.json({ error: 'Submission ID is required' }, 400)
  }
  
  try {
    const sessionCookie = c.get('sessionId')
    if (!sessionCookie) {
      return c.json({ error: 'Not authenticated' }, 401)
    }

    const userId = await getUserIdFromSession(sessionCookie, db)
    if (!userId) {
      return c.json({ error: 'Invalid session' }, 401)
    }

    const submission = await db
      .select()
      .from(bugSubmissions)
      .where(eq(bugSubmissions.id, submissionId))
      .limit(1)

    if (!submission[0]) {
      return c.json({ error: 'Submission not found' }, 404)
    }

    // Only the campaign owner or a site admin may review, verify or award a submission.
    const [campaign] = await db
      .select({
        ownerId: bugBountyCampaigns.ownerId,
        minReward: bugBountyCampaigns.minReward,
        maxReward: bugBountyCampaigns.maxReward,
        remainingBudget: bugBountyCampaigns.remainingBudget,
        status: bugBountyCampaigns.status,
        budgetEscrowed: bugBountyCampaigns.budgetEscrowed,
      })
      .from(bugBountyCampaigns)
      .where(eq(bugBountyCampaigns.id, submission[0].campaignId))
      .limit(1)

    if (campaign?.ownerId !== userId) {
      const [caller] = await db
        .select({ role: users.role })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1)
      if (caller?.role !== 'admin') {
        return c.json({ error: 'Only the campaign owner can update this submission' }, 403)
      }
    }

    const body = await c.req.json()

    if (body.rewardAmount !== undefined && body.rewardAmount !== null) {
      if (typeof body.rewardAmount !== 'number' || !Number.isFinite(body.rewardAmount) || body.rewardAmount < 0) {
        return c.json({ error: 'rewardAmount must be a non-negative number' }, 400)
      }
    }

    const alreadyAwarded = submission[0].status === 'AWARDED'
    const awarding = body.status === 'AWARDED' && !alreadyAwarded

    // Once awarded, the payout is final: no changing the status or the amount.
    if (alreadyAwarded) {
      if ((body.status !== undefined && body.status !== 'AWARDED') || (body.rewardAmount !== undefined && body.rewardAmount !== submission[0].rewardAmount)) {
        return c.json({ error: 'This submission has already been awarded and its status and reward can no longer change' }, 409)
      }
    }

    let awardAmount: number | null = null
    if (awarding) {
      if (!campaign) {
        return c.json({ error: 'Campaign not found' }, 404)
      }
      if (campaign.status === 'COMPLETED' || campaign.status === 'CANCELLED') {
        return c.json({ error: 'This campaign is closed and its remaining budget has been returned, so it can no longer award submissions' }, 409)
      }
      awardAmount = typeof body.rewardAmount === 'number' ? body.rewardAmount : submission[0].rewardAmount
      if (typeof awardAmount !== 'number') {
        return c.json({ error: 'rewardAmount is required to award a submission' }, 400)
      }
      if (awardAmount < campaign.minReward || (campaign.maxReward > 0 && awardAmount > campaign.maxReward)) {
        return c.json({ error: `rewardAmount must be between ${campaign.minReward} and ${campaign.maxReward} for this campaign` }, 400)
      }
      awardAmount = roundBbux(awardAmount)
    }

    const updateData: any = {
      updatedAt: new Date(),
    }

    // Only allow status updates and verification
    if (body.status !== undefined) {
      const validStatuses = ['SUBMITTED', 'REVIEWING', 'VERIFIED', 'REJECTED', 'DUPLICATE', 'RESOLVED', 'AWARDED']
      if (validStatuses.includes(body.status)) {
        updateData.status = body.status as 'SUBMITTED' | 'REVIEWING' | 'VERIFIED' | 'REJECTED' | 'DUPLICATE' | 'RESOLVED' | 'AWARDED'
        if (body.status === 'VERIFIED') {
          updateData.verifiedBy = userId
          updateData.verifiedAt = new Date()
        }
        if (awarding) {
          updateData.awardedAt = new Date()
          updateData.rewardAmount = awardAmount
        }
      }
    }
    if (body.verificationNotes !== undefined) {
      updateData.verificationNotes = body.verificationNotes
    }
    if (body.githubIssueUrl !== undefined) {
      updateData.githubIssueUrl = body.githubIssueUrl
    }
    if (body.githubIssueNumber !== undefined) {
      updateData.githubIssueNumber = body.githubIssueNumber
    }

    // When awarding, only update if the submission isn't already awarded, so two
    // concurrent award requests can't both pay out.
    const [updated] = await db
      .update(bugSubmissions)
      .set(updateData)
      .where(awarding
        ? and(eq(bugSubmissions.id, submissionId), ne(bugSubmissions.status, 'AWARDED'))
        : eq(bugSubmissions.id, submissionId))
      .returning()

    if (!updated) {
      return c.json({ error: 'This submission has already been awarded' }, 409)
    }

    if (awarding && awardAmount !== null && campaign) {
      const campaignId = submission[0].campaignId

      // Undo the award so the submission and budget stay consistent.
      const revertSubmission = () => db
        .update(bugSubmissions)
        .set({
          status: submission[0].status,
          rewardAmount: submission[0].rewardAmount,
          awardedAt: submission[0].awardedAt,
          verifiedBy: submission[0].verifiedBy,
          verifiedAt: submission[0].verifiedAt,
          verificationNotes: submission[0].verificationNotes,
          githubIssueUrl: submission[0].githubIssueUrl,
          githubIssueNumber: submission[0].githubIssueNumber,
          updatedAt: new Date(),
        })
        .where(eq(bugSubmissions.id, submissionId))

      // Deduct from the campaign budget only if enough remains and the campaign is
      // still open (both checked in the same statement).
      const deducted = await db
        .update(bugBountyCampaigns)
        .set({
          remainingBudget: sql`${bugBountyCampaigns.remainingBudget} - ${awardAmount}`,
          updatedAt: new Date(),
        })
        .where(and(
          eq(bugBountyCampaigns.id, campaignId),
          gte(bugBountyCampaigns.remainingBudget, awardAmount),
          ne(bugBountyCampaigns.status, 'COMPLETED'),
          ne(bugBountyCampaigns.status, 'CANCELLED'),
        ))
        .returning({ id: bugBountyCampaigns.id })

      if (deducted.length === 0) {
        await revertSubmission()
        return c.json({ error: `Not enough campaign budget left (remaining: ${campaign.remainingBudget ?? 0})` }, 400)
      }

      // Escrowed campaigns already hold this BBUX. Campaigns created before escrow
      // never took the budget, so charge the owner now.
      if (!campaign.budgetEscrowed) {
        const charged = await debitWallet(db, campaign.ownerId, awardAmount, { campaignId, submissionId, reason: 'award_unfunded_campaign' })
        if (!charged) {
          await db
            .update(bugBountyCampaigns)
            .set({ remainingBudget: sql`${bugBountyCampaigns.remainingBudget} + ${awardAmount}`, updatedAt: new Date() })
            .where(eq(bugBountyCampaigns.id, campaignId))
          await revertSubmission()
          return c.json({ error: `The campaign owner doesn't have the ${awardAmount} BBUX this award needs` }, 400)
        }
      }

      await creditPayout(db, submission[0].submitterId, awardAmount, { campaignId, submissionId })
    }

    // Create verification record if status changed
    if (body.status && body.status !== submission[0].status) {
      const validStatuses = ['SUBMITTED', 'REVIEWING', 'VERIFIED', 'REJECTED', 'DUPLICATE', 'RESOLVED', 'AWARDED']
      if (validStatuses.includes(body.status)) {
        await db.insert(bugSubmissionVerifications).values({
          id: crypto.randomUUID(),
          submissionId,
          verifierId: userId,
          step: verificationStepFor(body.status),
          status: verificationStatusFor(body.status),
          // Only log notes that are new, so resending the same notes doesn't repeat them.
          notes: body.verificationNotes && body.verificationNotes !== submission[0].verificationNotes ? body.verificationNotes : null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      }
    }

    return c.json(updated)
  } catch (error) {
    console.error('Error updating submission:', error)
    return c.json({ error: 'Failed to update submission' }, 500)
  }
})

export default app

