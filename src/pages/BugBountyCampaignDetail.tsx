import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useEscapeKey } from '../hooks/useEscapeKey'
import { api } from '../utils/api'
import { useAuth } from '../contexts/AuthProvider'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { ErrorMessage } from '../components/ErrorMessage'
import { PageMetadata } from '../components/PageMetadata'
import { PageContainer } from '../components/PageContainer'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { FocusRestoreBoundary } from '../components/FocusRestoreBoundary'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { FiArrowLeft, FiEdit, FiTrash2, FiPlus, FiDollarSign, FiTrendingUp, FiUsers, FiExternalLink, FiAlertCircle, FiPlay, FiPause, FiCheckCircle, FiXCircle, FiLock } from 'react-icons/fi'
import type { BugBountyCampaign, BugSubmission } from '../types'
import {
  CAMPAIGN_STATUS_LABEL,
  SUBMISSION_STATUS_LABEL,
  campaignStatusClass,
  formatBbux,
  severityClass,
  submissionStatusClass,
  type CampaignStatus,
} from '../utils/bugBounty'

/** What the owner can do from each status, matching the API's allowed moves. */
const STATUS_ACTIONS: Record<CampaignStatus, CampaignStatus[]> = {
  DRAFT: ['ACTIVE', 'CANCELLED'],
  ACTIVE: ['PAUSED', 'COMPLETED', 'CANCELLED'],
  PAUSED: ['ACTIVE', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
}

const SUBMISSION_FILTERS = ['', 'SUBMITTED', 'REVIEWING', 'VERIFIED', 'RESOLVED', 'AWARDED', 'REJECTED', 'DUPLICATE'] as const

export default function BugBountyCampaignDetail() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [campaign, setCampaign] = useState<BugBountyCampaign | null>(null)
  const [submissions, setSubmissions] = useState<BugSubmission[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [pendingStatus, setPendingStatus] = useState<CampaignStatus | null>(null)
  const [changingStatus, setChangingStatus] = useState(false)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [submissionFilter, setSubmissionFilter] = useState<string>('')
  const [submissionsTotal, setSubmissionsTotal] = useState(0)

  useEscapeKey(showDeleteConfirm, () => setShowDeleteConfirm(false))

  useEffect(() => {
    if (id) {
      loadCampaign()
    }
  }, [id])

  useEffect(() => {
    if (id) {
      loadSubmissions()
    }
  }, [id, submissionFilter, user?.id])

  const loadCampaign = async () => {
    if (!id) return
    try {
      setLoading(true)
      setError(null)
      const data = await api.getBugBountyCampaign(id)
      setCampaign(data)
    } catch (err: any) {
      setError(err.message || 'Failed to load campaign')
    } finally {
      setLoading(false)
    }
  }

  const loadSubmissions = async () => {
    if (!id) return
    try {
      const response = await api.getBugSubmissions(id, { limit: 50, status: submissionFilter || undefined })
      setSubmissions(response.submissions)
      setSubmissionsTotal((response as any).pagination?.total ?? response.submissions.length)
    } catch (err: any) {
      console.error('Failed to load submissions:', err)
    }
  }

  const handleDelete = async () => {
    if (!id) return
    try {
      setDeleting(true)
      await api.deleteBugBountyCampaign(id)
      navigate('/bug-bounty/campaigns')
    } catch (err: any) {
      setError(err.message || 'Failed to delete campaign')
    } finally {
      setDeleting(false)
      setShowDeleteConfirm(false)
    }
  }

  const changeStatus = async (status: CampaignStatus) => {
    if (!id) return
    try {
      setChangingStatus(true)
      setStatusError(null)
      const updated = await api.updateBugBountyCampaign(id, { status })
      setCampaign((prev) => (prev ? { ...prev, ...updated } : prev))
    } catch (err: any) {
      setStatusError(err.message || 'Failed to update the campaign')
    } finally {
      setChangingStatus(false)
      setPendingStatus(null)
    }
  }

  const getStatusColor = campaignStatusClass
  const formatCurrency = formatBbux

  const isOwner = Boolean(user && campaign && user.id === campaign.ownerId)
  const canManage = Boolean(isOwner || (user && user.role === 'admin'))
  const isClosed = campaign?.status === 'COMPLETED' || campaign?.status === 'CANCELLED'
  const awardedTotal = campaign?.awardedTotal ?? Math.max((campaign?.totalBudget ?? 0) - (campaign?.remainingBudget ?? 0), 0)

  if (loading) {
    return (
      <div className="w-full min-w-0 flex items-center justify-center">
        <LoadingSpinner />
      </div>
    )
  }

  if (error || !campaign) {
    return (
      <div className="w-full min-w-0">
        <PageMetadata title="Campaign Not Found" />
        <PageContainer maxWidth="narrow">
          <div className="text-center">
            <ErrorMessage message={error || 'Campaign not found'} />
            <Link
              to="/bug-bounty/campaigns"
              className="inline-flex items-center gap-2 mt-4 text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <FiArrowLeft className="w-4 h-4" />
              Back to Campaigns
            </Link>
          </div>
        </PageContainer>
      </div>
    )
  }

  return (
    <div className="w-full min-w-0">
      <PageMetadata
        title={campaign.title}
        description={campaign.description}
      />
      
      <PageContainer maxWidth="wide">
        {/* Header */}
        <div className="mb-6">
          <Breadcrumbs
            className="mb-3"
            items={[
              { label: 'Bug bounty programs', to: '/bug-bounty/campaigns' },
              {
                label:
                  campaign.title.length > 48 ? `${campaign.title.slice(0, 48)}…` : campaign.title,
              },
            ]}
          />
          <Link
            to="/bug-bounty/campaigns"
            className="inline-flex items-center gap-2 text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 mb-4"
          >
            <FiArrowLeft className="w-4 h-4" />
            Back to Campaigns
          </Link>
          
          <div className="flex flex-col gap-4 @xl/main:flex-row @xl/main:items-start @xl/main:justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-neutral-900 dark:text-white">
                  {campaign.title}
                </h1>
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(campaign.status)}`}>
                  {campaign.status}
                </span>
              </div>
              <p className="text-neutral-600 dark:text-neutral-400 mb-4">
                {campaign.description}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-sm text-neutral-600 dark:text-neutral-400">
                {campaign.owner && (
                  <span>
                    Created by <Link to={`/users/${campaign.owner.username}`} className="text-indigo-600 dark:text-indigo-400 hover:underline">{campaign.owner.username}</Link>
                  </span>
                )}
                <span>Created {new Date(campaign.createdAt).toLocaleDateString()}</span>
                {campaign.startDate && (
                  <span>Started {new Date(campaign.startDate).toLocaleDateString()}</span>
                )}
                {campaign.endDate && (
                  <span>Ends {new Date(campaign.endDate).toLocaleDateString()}</span>
                )}
              </div>
            </div>
            
            {isOwner && campaign.status !== 'COMPLETED' && campaign.status !== 'CANCELLED' && (
              <div className="flex gap-2">
                <Link
                  to={`/bug-bounty/campaigns/${campaign.id}/edit`}
                  className="inline-flex items-center gap-2 px-4 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors"
                >
                  <FiEdit className="w-4 h-4" />
                  Edit
                </Link>
                {campaign.status === 'DRAFT' && (
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 border border-red-300 dark:border-red-700 rounded-lg bg-white dark:bg-neutral-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                  <FiTrash2 className="w-4 h-4" />
                  Delete
                </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Delete Confirmation Modal */}
        {showDeleteConfirm && (
          <FocusRestoreBoundary>
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div role="dialog" aria-modal="true" className="bg-white dark:bg-neutral-800 rounded-lg p-6 max-w-md w-full">
              <h3 className="text-xl font-semibold text-neutral-900 dark:text-white mb-2">
                Delete Campaign?
              </h3>
              <p className="text-neutral-600 dark:text-neutral-400 mb-6">
                Are you sure you want to delete this campaign? This action cannot be undone.
              </p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-4 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {deleting ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
          </FocusRestoreBoundary>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-6">
            <ErrorMessage message={error} />
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 @3xl/main:grid-cols-3">
          {/* Main Content */}
          <div className="space-y-6 @3xl/main:col-span-2">
            {/* Campaign Stats */}
            <div className="bg-white dark:bg-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-700 p-6">
              <h2 className="text-xl font-semibold text-neutral-900 dark:text-white mb-4">
                Campaign Statistics
              </h2>
              <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2">
                <div>
                  <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400 mb-1">
                    <FiDollarSign className="w-4 h-4" />
                    <span className="text-sm">Total Budget</span>
                  </div>
                  <p className="text-2xl font-bold text-neutral-900 dark:text-white">
                    {formatCurrency(campaign.totalBudget)}
                  </p>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400 mb-1">
                    <FiTrendingUp className="w-4 h-4" />
                    <span className="text-sm">{isClosed ? 'Paid in awards' : 'Remaining'}</span>
                  </div>
                  <p className="text-2xl font-bold text-neutral-900 dark:text-white">
                    {formatCurrency(isClosed ? awardedTotal : campaign.remainingBudget)}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    {isClosed
                      ? campaign.budgetEscrowed !== false
                        ? `${formatCurrency(Math.max(campaign.totalBudget - awardedTotal, 0))} returned to the owner`
                        : 'Campaign closed'
                      : campaign.totalBudget > 0
                        ? `${formatCurrency(awardedTotal)} paid in awards`
                        : 'No budget'}
                  </p>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400 mb-1">
                    <FiUsers className="w-4 h-4" />
                    <span className="text-sm">Submissions</span>
                  </div>
                  <p className="text-2xl font-bold text-neutral-900 dark:text-white">
                    {campaign.submissionsCount ?? submissionsTotal}
                  </p>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400 mb-1">
                    <FiAlertCircle className="w-4 h-4" />
                    <span className="text-sm">Reward Range</span>
                  </div>
                  <p className="text-lg font-semibold text-neutral-900 dark:text-white">
                    {formatCurrency(campaign.minReward)} - {formatCurrency(campaign.maxReward)}
                  </p>
                </div>
              </div>
            </div>

            {/* Repository Link */}
            {campaign.repository && (
              <div className="bg-white dark:bg-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-700 p-6">
                <h2 className="text-xl font-semibold text-neutral-900 dark:text-white mb-2">
                  Linked Repository
                </h2>
                <a
                  href={campaign.repository.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  {campaign.repository.fullName}
                  <FiExternalLink className="w-4 h-4" />
                </a>
              </div>
            )}

            {/* Scope & Rules */}
            {(campaign.scope || campaign.rules) && (
              <div className="bg-white dark:bg-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-700 p-6">
                <h2 className="text-xl font-semibold text-neutral-900 dark:text-white mb-4">
                  Campaign Details
                </h2>
                {campaign.scope && (
                  <div className="mb-4">
                    <h3 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                      Scope
                    </h3>
                    <div className="bg-neutral-50 dark:bg-neutral-900 rounded-lg p-4">
                      <pre className="text-sm text-neutral-900 dark:text-white whitespace-pre-wrap">
                        {typeof campaign.scope === 'string' ? campaign.scope : JSON.stringify(campaign.scope, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
                {campaign.rules && (
                  <div>
                    <h3 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                      Rules
                    </h3>
                    <div className="bg-neutral-50 dark:bg-neutral-900 rounded-lg p-4">
                      <pre className="text-sm text-neutral-900 dark:text-white whitespace-pre-wrap">
                        {typeof campaign.rules === 'string' ? campaign.rules : JSON.stringify(campaign.rules, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Submissions */}
            <div className="bg-white dark:bg-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-700 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="text-xl font-semibold text-neutral-900 dark:text-white">
                  {canManage ? 'Reports to review' : 'Bug Submissions'}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {canManage && (
                    <select
                      aria-label="Filter reports by status"
                      value={submissionFilter}
                      onChange={(e) => setSubmissionFilter(e.target.value)}
                      className="px-3 py-2 text-sm border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
                    >
                      {SUBMISSION_FILTERS.map((f) => (
                        <option key={f} value={f}>
                          {f ? SUBMISSION_STATUS_LABEL[f] : 'All statuses'}
                        </option>
                      ))}
                    </select>
                  )}
                  {user && !isOwner && campaign.status === 'ACTIVE' && (
                    <Link
                      to={`/bug-bounty/campaigns/${campaign.id}/submit`}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition-colors"
                    >
                      <FiPlus className="w-4 h-4" />
                      Submit Bug
                    </Link>
                  )}
                </div>
              </div>
              {!canManage && (
                <p className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-4">
                  <FiLock className="w-3.5 h-3.5 shrink-0" />
                  Report details are private to the campaign owner and the reporter.
                </p>
              )}
              {submissions.length === 0 ? (
                <p className="text-neutral-600 dark:text-neutral-400 text-center py-8">
                  {submissionFilter
                    ? 'No reports with this status.'
                    : campaign.status === 'ACTIVE'
                      ? (isOwner ? 'No reports yet.' : 'No submissions yet. Be the first to submit a bug!')
                      : 'No reports yet.'}
                </p>
              ) : (
                <div className="space-y-4">
                  {submissions.map((submission) => {
                    const body = (
                      <>
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <h3 className={`text-lg font-semibold ${submission.redacted ? 'text-neutral-500 dark:text-neutral-400 italic' : 'text-neutral-900 dark:text-white'}`}>
                            {submission.redacted ? 'Private report' : submission.title}
                          </h3>
                          <div className="flex shrink-0 gap-2">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${submissionStatusClass(submission.status)}`}>
                              {SUBMISSION_STATUS_LABEL[submission.status]}
                            </span>
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${severityClass(submission.severity)}`}>
                              {submission.severity}
                            </span>
                          </div>
                        </div>
                        {!submission.redacted && (
                          <p className="text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2 mb-2">
                            {submission.description}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-500 dark:text-neutral-400">
                          {submission.submitter && <span>By {submission.submitter.username}</span>}
                          {submission.status === 'AWARDED' && submission.rewardAmount != null && (
                            <span>Reward: {formatCurrency(submission.rewardAmount)}</span>
                          )}
                          <span>Submitted {new Date(submission.createdAt).toLocaleDateString()}</span>
                        </div>
                      </>
                    )
                    return submission.redacted ? (
                      <div key={submission.id} className="p-4 border border-neutral-200 dark:border-neutral-700 rounded-lg">
                        {body}
                      </div>
                    ) : (
                      <Link
                        key={submission.id}
                        to={`/bug-bounty/submissions/${submission.id}`}
                        className="block p-4 border border-neutral-200 dark:border-neutral-700 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-700/50 transition-colors"
                      >
                        {body}
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Owner controls */}
            {canManage && (
              <div className="bg-white dark:bg-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-700 p-6">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-1">
                  Manage campaign
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-4">
                  {campaign.status === 'DRAFT' && 'This campaign is a draft. Only you can see it, and nobody can send reports until you activate it.'}
                  {campaign.status === 'ACTIVE' && 'Open for reports. Pause it to stop new reports while you catch up; you can still review and award.'}
                  {campaign.status === 'PAUSED' && 'Paused: no new reports. You can still review and award the ones you have.'}
                  {campaign.status === 'COMPLETED' && 'Completed. The unspent budget has been returned to your wallet.'}
                  {campaign.status === 'CANCELLED' && 'Cancelled. The unspent budget has been returned to your wallet.'}
                </p>
                {statusError && (
                  <div className="mb-3">
                    <ErrorMessage message={statusError} />
                  </div>
                )}
                <div className="flex flex-col gap-2">
                  {STATUS_ACTIONS[campaign.status].map((next) => {
                    const meta = {
                      ACTIVE: { label: campaign.status === 'PAUSED' ? 'Resume' : 'Activate', icon: FiPlay, cls: 'bg-indigo-600 hover:bg-indigo-700 text-white border-transparent' },
                      PAUSED: { label: 'Pause', icon: FiPause, cls: 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-700' },
                      COMPLETED: { label: 'Complete', icon: FiCheckCircle, cls: 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-700' },
                      CANCELLED: { label: 'Cancel campaign', icon: FiXCircle, cls: 'bg-white dark:bg-neutral-800 text-red-600 dark:text-red-400 border-red-300 dark:border-red-700 hover:bg-red-50 dark:hover:bg-red-900/20' },
                      DRAFT: { label: 'Draft', icon: FiEdit, cls: '' },
                    }[next]
                    const Icon = meta.icon
                    return (
                      <button
                        key={next}
                        type="button"
                        disabled={changingStatus}
                        onClick={() => setPendingStatus(next)}
                        className={`inline-flex items-center justify-center gap-2 px-4 py-2 border rounded-lg font-medium transition-colors disabled:opacity-50 ${meta.cls}`}
                      >
                        <Icon className="w-4 h-4" />
                        {meta.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Campaign Info */}
            <div className="bg-white dark:bg-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-700 p-6">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">
                Campaign Information
              </h3>
              <div className="space-y-3 text-sm">
                <div>
                  <span className="text-neutral-600 dark:text-neutral-400">Status:</span>
                  <span className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(campaign.status)}`}>
                    {CAMPAIGN_STATUS_LABEL[campaign.status]}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-600 dark:text-neutral-400">Public:</span>
                  <span className="ml-2 text-neutral-900 dark:text-white">
                    {campaign.isPublic ? 'Yes' : 'No'}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-600 dark:text-neutral-400">Team Bounties:</span>
                  <span className="ml-2 text-neutral-900 dark:text-white">
                    {campaign.allowTeamBounties ? 'Allowed' : 'Not Allowed'}
                  </span>
                </div>
                {campaign.startDate && (
                  <div>
                    <span className="text-neutral-600 dark:text-neutral-400">Start Date:</span>
                    <span className="ml-2 text-neutral-900 dark:text-white">
                      {new Date(campaign.startDate).toLocaleDateString()}
                    </span>
                  </div>
                )}
                {campaign.endDate && (
                  <div>
                    <span className="text-neutral-600 dark:text-neutral-400">End Date:</span>
                    <span className="ml-2 text-neutral-900 dark:text-white">
                      {new Date(campaign.endDate).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <ConfirmDialog
          open={pendingStatus !== null}
          title={
            pendingStatus === 'ACTIVE'
              ? campaign.status === 'PAUSED' ? 'Resume this campaign?' : 'Activate this campaign?'
              : pendingStatus === 'PAUSED'
                ? 'Pause this campaign?'
                : pendingStatus === 'COMPLETED'
                  ? 'Complete this campaign?'
                  : 'Cancel this campaign?'
          }
          confirmLabel={
            pendingStatus === 'ACTIVE'
              ? campaign.status === 'PAUSED' ? 'Resume' : 'Activate'
              : pendingStatus === 'PAUSED'
                ? 'Pause'
                : pendingStatus === 'COMPLETED'
                  ? 'Complete'
                  : 'Cancel campaign'
          }
          cancelLabel="Not now"
          tone={pendingStatus === 'CANCELLED' ? 'danger' : 'primary'}
          busy={changingStatus}
          onConfirm={() => pendingStatus && changeStatus(pendingStatus)}
          onCancel={() => setPendingStatus(null)}
        >
          {pendingStatus === 'ACTIVE' &&
            (campaign.status === 'PAUSED'
              ? 'People can send new reports again.'
              : 'The campaign becomes visible and people can start sending reports. It can be paused later, but not turned back into a draft.')}
          {pendingStatus === 'PAUSED' && 'No new reports will be accepted until you resume. You can still review and award existing reports.'}
          {(pendingStatus === 'COMPLETED' || pendingStatus === 'CANCELLED') && (
            <>
              The campaign closes for good and the unspent {formatCurrency(campaign.remainingBudget)} goes back to your wallet. You won't be able to award any
              more reports, so award the ones you want to pay first.
            </>
          )}
        </ConfirmDialog>
      </PageContainer>
    </div>
  )
}

