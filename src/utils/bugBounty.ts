import type { BugBountyCampaign, BugSubmission } from '../types'

export type CampaignStatus = BugBountyCampaign['status']
export type SubmissionStatus = BugSubmission['status']
export type Severity = BugSubmission['severity']

export const formatBbux = (amount: number) =>
  `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amount)} BBUX`

export const CAMPAIGN_STATUS_LABEL: Record<CampaignStatus, string> = {
  DRAFT: 'Draft',
  ACTIVE: 'Active',
  PAUSED: 'Paused',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

export const SUBMISSION_STATUS_LABEL: Record<SubmissionStatus, string> = {
  SUBMITTED: 'Submitted',
  REVIEWING: 'In review',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
  DUPLICATE: 'Duplicate',
  RESOLVED: 'Resolved',
  AWARDED: 'Awarded',
}

export function campaignStatusClass(status: string): string {
  switch (status) {
    case 'ACTIVE':
      return 'bg-green-100 dark:bg-green-600 text-green-700 dark:text-white'
    case 'PAUSED':
      return 'bg-yellow-100 dark:bg-yellow-600 text-yellow-700 dark:text-white'
    case 'COMPLETED':
      return 'bg-blue-100 dark:bg-blue-600 text-blue-700 dark:text-white'
    case 'CANCELLED':
      return 'bg-red-100 dark:bg-red-600 text-red-700 dark:text-white'
    case 'DRAFT':
      return 'bg-gray-100 dark:bg-gray-600 text-gray-700 dark:text-white'
    default:
      return 'bg-neutral-100 dark:bg-neutral-600 text-neutral-700 dark:text-white'
  }
}

export function submissionStatusClass(status: string): string {
  switch (status) {
    case 'AWARDED':
      return 'bg-green-100 dark:bg-green-600 text-green-700 dark:text-white'
    case 'VERIFIED':
    case 'RESOLVED':
      return 'bg-blue-100 dark:bg-blue-600 text-blue-700 dark:text-white'
    case 'REVIEWING':
      return 'bg-yellow-100 dark:bg-yellow-600 text-yellow-700 dark:text-white'
    case 'REJECTED':
    case 'DUPLICATE':
      return 'bg-red-100 dark:bg-red-600 text-red-700 dark:text-white'
    default:
      return 'bg-gray-100 dark:bg-gray-600 text-gray-700 dark:text-white'
  }
}

export function severityClass(severity: string): string {
  switch (severity) {
    case 'CRITICAL':
      return 'bg-red-100 dark:bg-red-600 text-red-700 dark:text-white'
    case 'HIGH':
      return 'bg-orange-100 dark:bg-orange-600 text-orange-700 dark:text-white'
    case 'MEDIUM':
      return 'bg-yellow-100 dark:bg-yellow-600 text-yellow-700 dark:text-white'
    case 'LOW':
      return 'bg-blue-100 dark:bg-blue-600 text-blue-700 dark:text-white'
    default:
      return 'bg-gray-100 dark:bg-gray-600 text-gray-700 dark:text-white'
  }
}

/**
 * A starting award for a report: the campaign's reward for that severity if it
 * set one, kept inside the campaign's min/max range and what's left of its budget.
 */
export function suggestedReward(
  severity: Severity,
  campaign: { minReward: number; maxReward: number; remainingBudget: number; severityLevels?: string | null },
): number {
  let reward: number | undefined
  if (campaign.severityLevels) {
    try {
      const levels = JSON.parse(campaign.severityLevels)
      const value = levels?.[severity]?.reward
      if (typeof value === 'number' && Number.isFinite(value)) reward = value
    } catch {
      // Not JSON: fall back to the range below.
    }
  }
  if (reward === undefined) reward = severity === 'CRITICAL' || severity === 'HIGH' ? campaign.maxReward : campaign.minReward
  const max = campaign.maxReward > 0 ? campaign.maxReward : reward
  const clamped = Math.min(Math.max(reward, campaign.minReward), max, campaign.remainingBudget)
  return Math.round(clamped * 100) / 100
}
