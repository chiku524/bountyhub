import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { FiArrowLeft, FiAward, FiCheckCircle, FiClock, FiCopy, FiExternalLink, FiXCircle } from 'react-icons/fi'
import { api } from '../utils/api'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { ErrorMessage } from '../components/ErrorMessage'
import { PageMetadata } from '../components/PageMetadata'
import { PageContainer } from '../components/PageContainer'
import { Breadcrumbs } from '../components/Breadcrumbs'
import { ConfirmDialog } from '../components/ConfirmDialog'
import type { BugSubmission } from '../types'
import {
  SUBMISSION_STATUS_LABEL,
  formatBbux,
  severityClass,
  submissionStatusClass,
  suggestedReward,
  type SubmissionStatus,
} from '../utils/bugBounty'

interface SubmissionCampaign {
  id: string
  title: string
  ownerId: string
  status: 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED'
  minReward: number
  maxReward: number
  remainingBudget: number
  severityLevels?: string | null
}

type SubmissionWithCampaign = Omit<BugSubmission, 'campaign'> & { campaign: SubmissionCampaign }

/** Review steps an owner can move a report to, short of awarding it. */
const REVIEW_ACTIONS: { status: SubmissionStatus; label: string; icon: typeof FiClock }[] = [
  { status: 'REVIEWING', label: 'Start review', icon: FiClock },
  { status: 'VERIFIED', label: 'Mark verified', icon: FiCheckCircle },
  { status: 'RESOLVED', label: 'Mark resolved', icon: FiCheckCircle },
  { status: 'DUPLICATE', label: 'Duplicate', icon: FiCopy },
  { status: 'REJECTED', label: 'Reject', icon: FiXCircle },
]

const card = 'bg-white dark:bg-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-700 p-6'
const input =
  'w-full px-4 py-2 border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent'

const STEP_LABEL: Record<string, string> = {
  INITIAL_REVIEW: 'Review',
  REPRODUCTION: 'Reproduction',
  IMPACT_ASSESSMENT: 'Impact assessment',
  VERIFICATION: 'Verification',
  FINAL_REVIEW: 'Final review',
}

const OUTCOME_LABEL: Record<string, string> = {
  PENDING: 'reopened',
  IN_PROGRESS: 'started',
  APPROVED: 'approved',
  REJECTED: 'rejected',
}

function historyLabel(step: string, status: string): string {
  return `${STEP_LABEL[step] ?? 'Review'} ${OUTCOME_LABEL[status] ?? status.toLowerCase()}`
}

function Field({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div>
      <h3 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">{label}</h3>
      <div className="bg-neutral-50 dark:bg-neutral-900 rounded-lg p-4">
        <p className="text-sm text-neutral-900 dark:text-white whitespace-pre-wrap break-words">{value}</p>
      </div>
    </div>
  )
}

export default function BugBountySubmissionDetail() {
  const { id } = useParams<{ id: string }>()
  const [submission, setSubmission] = useState<SubmissionWithCampaign | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notes, setNotes] = useState('')
  const [rewardInput, setRewardInput] = useState('')
  const [confirmAward, setConfirmAward] = useState(false)

  const load = useCallback(async () => {
    if (!id) return
    try {
      setError(null)
      const data = (await api.getBugSubmission(id)) as unknown as SubmissionWithCampaign
      setSubmission(data)
      setNotes(data.verificationNotes ?? '')
      setRewardInput(
        data.status === 'AWARDED' && data.rewardAmount != null
          ? String(data.rewardAmount)
          : String(suggestedReward(data.severity, data.campaign)),
      )
    } catch (err: any) {
      setError(err?.message || 'Failed to load this report')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const changeStatus = async (status: SubmissionStatus) => {
    if (!id || !submission) return
    setBusy(true)
    setActionError(null)
    setNotice(null)
    try {
      await api.updateBugSubmission(id, { status, verificationNotes: notes })
      setNotice(`Marked as ${SUBMISSION_STATUS_LABEL[status].toLowerCase()}.`)
      await load()
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update this report')
    } finally {
      setBusy(false)
    }
  }

  const saveNotes = async () => {
    if (!id) return
    setBusy(true)
    setActionError(null)
    setNotice(null)
    try {
      await api.updateBugSubmission(id, { verificationNotes: notes })
      setNotice('Notes saved.')
      await load()
    } catch (err: any) {
      setActionError(err?.message || 'Failed to save notes')
    } finally {
      setBusy(false)
    }
  }

  const award = async () => {
    if (!id) return
    const amount = Number(rewardInput)
    setBusy(true)
    setActionError(null)
    setNotice(null)
    try {
      await api.updateBugSubmission(id, { status: 'AWARDED', rewardAmount: amount, verificationNotes: notes })
      setNotice(`Awarded ${formatBbux(amount)}. It has been paid to the reporter's wallet.`)
      await load()
    } catch (err: any) {
      setActionError(err?.message || 'Failed to award this report')
    } finally {
      setBusy(false)
      setConfirmAward(false)
    }
  }

  if (loading) {
    return (
      <div className="w-full min-w-0 flex items-center justify-center">
        <LoadingSpinner />
      </div>
    )
  }

  if (error || !submission) {
    return (
      <div className="w-full min-w-0">
        <PageMetadata title="Report unavailable" />
        <PageContainer maxWidth="narrow">
          <div className="text-center">
            <ErrorMessage message={error || 'Report not found'} />
            <Link
              to="/bug-bounty/campaigns"
              className="inline-flex items-center gap-2 mt-4 text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <FiArrowLeft className="w-4 h-4" />
              Back to campaigns
            </Link>
          </div>
        </PageContainer>
      </div>
    )
  }

  const { campaign } = submission
  const awarded = submission.status === 'AWARDED'
  const campaignClosed = campaign.status === 'COMPLETED' || campaign.status === 'CANCELLED'
  const amount = Number(rewardInput)
  const max = campaign.maxReward > 0 ? campaign.maxReward : Infinity
  const amountProblem =
    rewardInput.trim() === '' || !Number.isFinite(amount)
      ? 'Enter an amount.'
      : amount < campaign.minReward
        ? `The minimum reward is ${formatBbux(campaign.minReward)}.`
        : amount > max
          ? `The maximum reward is ${formatBbux(campaign.maxReward)}.`
          : amount > campaign.remainingBudget
            ? `Only ${formatBbux(campaign.remainingBudget)} of budget is left.`
            : null

  return (
    <div className="w-full min-w-0">
      <PageMetadata title={submission.title || 'Bug report'} />
      <PageContainer maxWidth="wide">
        <div className="mb-6">
          <Breadcrumbs
            className="mb-3"
            items={[
              { label: 'Bug bounty programs', to: '/bug-bounty/campaigns' },
              { label: campaign.title.length > 40 ? `${campaign.title.slice(0, 40)}…` : campaign.title, to: `/bug-bounty/campaigns/${campaign.id}` },
              { label: 'Report' },
            ]}
          />
          <Link
            to={`/bug-bounty/campaigns/${campaign.id}`}
            className="inline-flex items-center gap-2 text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 mb-4"
          >
            <FiArrowLeft className="w-4 h-4" />
            Back to campaign
          </Link>
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold text-neutral-900 dark:text-white break-words">{submission.title}</h1>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${severityClass(submission.severity)}`}>
              {submission.severity}
            </span>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${submissionStatusClass(submission.status)}`}>
              {SUBMISSION_STATUS_LABEL[submission.status]}
            </span>
          </div>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Reported
            {submission.submitter && (
              <>
                {' '}by{' '}
                <Link to={`/users/${submission.submitter.username}`} className="text-indigo-600 dark:text-indigo-400 hover:underline">
                  {submission.submitter.username}
                </Link>
              </>
            )}{' '}
            on {new Date(submission.createdAt).toLocaleDateString()}
          </p>
        </div>

        {notice && (
          <div role="status" className="mb-6 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800 dark:border-green-700 dark:bg-green-900/30 dark:text-green-200">
            {notice}
          </div>
        )}
        {actionError && (
          <div className="mb-6">
            <ErrorMessage message={actionError} />
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 @3xl/main:grid-cols-3">
          <div className="space-y-6 @3xl/main:col-span-2">
            <div className={`${card} space-y-4`}>
              <h2 className="text-xl font-semibold text-neutral-900 dark:text-white">Report</h2>
              <Field label="Description" value={submission.description} />
              <Field label="Steps to reproduce" value={submission.stepsToReproduce} />
              <Field label="Impact" value={submission.impact} />
              <Field label="Suggested fix" value={submission.suggestedFix} />
              {submission.githubIssueUrl && (
                <a
                  href={submission.githubIssueUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Linked GitHub issue
                  <FiExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>

            {submission.verifications && submission.verifications.length > 0 && (
              <div className={card}>
                <h2 className="text-xl font-semibold text-neutral-900 dark:text-white mb-4">Review history</h2>
                <ul className="space-y-3">
                  {submission.verifications.map((v) => (
                    <li key={v.id} className="text-sm border-l-2 border-neutral-200 dark:border-neutral-700 pl-3">
                      <div className="text-neutral-900 dark:text-white font-medium">
                        {historyLabel(v.step, v.status)}
                      </div>
                      {v.notes && <p className="text-neutral-600 dark:text-neutral-400 whitespace-pre-wrap">{v.notes}</p>}
                      <div className="text-xs text-neutral-500 dark:text-neutral-400">{new Date(v.createdAt).toLocaleString()}</div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="space-y-6">
            {awarded && (
              <div className={card}>
                <div className="flex items-center gap-2 text-green-700 dark:text-green-400 mb-1">
                  <FiAward className="w-5 h-5" />
                  <span className="font-semibold">Awarded</span>
                </div>
                <p className="text-2xl font-bold text-neutral-900 dark:text-white">{formatBbux(submission.rewardAmount ?? 0)}</p>
                {submission.awardedAt && (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    Paid on {new Date(submission.awardedAt).toLocaleDateString()}. Awards are final.
                  </p>
                )}
              </div>
            )}

            {submission.canReview && !awarded && (
              <>
                <div className={card}>
                  <h2 className="text-lg font-semibold text-neutral-900 dark:text-white mb-1">Review</h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-4">
                    Only you and the reporter can see this report and your notes.
                  </p>
                  <label htmlFor="review-notes" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                    Notes for the reporter
                  </label>
                  <textarea
                    id="review-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={4}
                    className={`${input} mb-2`}
                    placeholder="What you checked, what you found, or why you're closing it"
                  />
                  <button
                    type="button"
                    onClick={saveNotes}
                    disabled={busy || notes === (submission.verificationNotes ?? '')}
                    className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50 disabled:no-underline mb-4"
                  >
                    Save notes
                  </button>
                  <div className="flex flex-wrap gap-2">
                    {REVIEW_ACTIONS.filter((a) => a.status !== submission.status).map(({ status, label, icon: Icon }) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => changeStatus(status)}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border border-neutral-300 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors disabled:opacity-50"
                      >
                        <Icon className="w-4 h-4" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={card}>
                  <h2 className="text-lg font-semibold text-neutral-900 dark:text-white mb-1">Award</h2>
                  {campaignClosed ? (
                    <p className="text-sm text-neutral-600 dark:text-neutral-400">
                      This campaign is {campaign.status.toLowerCase()} and its remaining budget has been returned, so it can't pay awards.
                    </p>
                  ) : (
                    <>
                      <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-4">
                        Pays the reporter from the campaign budget straight away. Rewards for this campaign are {formatBbux(campaign.minReward)} to{' '}
                        {formatBbux(campaign.maxReward)}, and {formatBbux(campaign.remainingBudget)} is left.
                      </p>
                      <label htmlFor="reward-amount" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                        Reward (BBUX)
                      </label>
                      <input
                        id="reward-amount"
                        type="number"
                        min={campaign.minReward}
                        max={Number.isFinite(max) ? max : undefined}
                        step="0.01"
                        value={rewardInput}
                        onChange={(e) => setRewardInput(e.target.value)}
                        className={input}
                        aria-describedby="reward-hint"
                      />
                      <p id="reward-hint" className={`text-xs mt-1 ${amountProblem ? 'text-red-600 dark:text-red-400' : 'text-neutral-500 dark:text-neutral-400'}`}>
                        {amountProblem ?? `Suggested for ${submission.severity.toLowerCase()} severity.`}
                      </p>
                      <button
                        type="button"
                        onClick={() => setConfirmAward(true)}
                        disabled={busy || amountProblem !== null}
                        className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <FiAward className="w-4 h-4" />
                        Award {amountProblem ? '' : formatBbux(amount)}
                      </button>
                    </>
                  )}
                </div>
              </>
            )}

            {!submission.canReview && !awarded && (
              <div className={card}>
                <h2 className="text-lg font-semibold text-neutral-900 dark:text-white mb-1">Status</h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  Only you and the campaign owner can see this report. You'll see the owner's notes here, and the reward lands in your wallet when
                  the report is awarded.
                </p>
                {submission.verificationNotes && <Field label="Owner's notes" value={submission.verificationNotes} />}
              </div>
            )}
          </div>
        </div>

        <ConfirmDialog
          open={confirmAward}
          title={`Award ${Number.isFinite(amount) ? formatBbux(amount) : ''}?`}
          confirmLabel="Award and pay"
          busy={busy}
          onConfirm={award}
          onCancel={() => setConfirmAward(false)}
        >
          {submission.submitter?.username ?? 'The reporter'} will be paid from this campaign's budget right away. An award can't be changed or taken
          back.
        </ConfirmDialog>
      </PageContainer>
    </div>
  )
}
