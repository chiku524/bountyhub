import { eq } from 'drizzle-orm'
import { users } from '../../drizzle/schema'
import { getUserIdFromSession } from '../../src/utils/auth'
import type { Db } from '../../src/utils/db'

export type CampaignStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED'

/**
 * Which status a campaign may move to from each status.
 * A campaign never goes back to draft once it has been opened, and a closed
 * campaign (completed or cancelled) has returned its budget, so it is final.
 */
export const CAMPAIGN_TRANSITIONS: Record<CampaignStatus, CampaignStatus[]> = {
  DRAFT: ['ACTIVE', 'CANCELLED'],
  ACTIVE: ['PAUSED', 'COMPLETED', 'CANCELLED'],
  PAUSED: ['ACTIVE', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
}

export function canTransition(from: string, to: string): boolean {
  return (CAMPAIGN_TRANSITIONS[from as CampaignStatus] ?? []).includes(to as CampaignStatus)
}

export interface Viewer {
  id: string
  isAdmin: boolean
}

/** The signed-in user making this request, or null for an anonymous visitor. */
export async function getViewer(sessionId: string | undefined, db: Db): Promise<Viewer | null> {
  if (!sessionId) return null
  const userId = await getUserIdFromSession(sessionId, db)
  if (!userId) return null
  const [row] = await db.select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1)
  return { id: userId, isAdmin: row?.role === 'admin' }
}

/** Fields of a bug report that describe the vulnerability itself. */
const PRIVATE_SUBMISSION_FIELDS = [
  'title',
  'description',
  'stepsToReproduce',
  'impact',
  'suggestedFix',
  'evidence',
  'verificationNotes',
  'githubIssueUrl',
  'githubIssueNumber',
] as const

/**
 * Bug reports can describe unpatched vulnerabilities, so only the campaign owner,
 * an admin and the person who sent the report may read its details. Everyone else
 * sees that a report exists, with its severity, status and reward.
 */
export function canReadSubmission(viewer: Viewer | null, campaignOwnerId: string, submitterId: string): boolean {
  if (!viewer) return false
  return viewer.isAdmin || viewer.id === campaignOwnerId || viewer.id === submitterId
}

export function redactSubmission<T extends Record<string, unknown>>(submission: T): T & { redacted: true } {
  const copy: Record<string, unknown> = { ...submission }
  for (const field of PRIVATE_SUBMISSION_FIELDS) {
    if (field in copy) copy[field] = null
  }
  return { ...(copy as T), redacted: true }
}
