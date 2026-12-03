import { describe, expect, it } from 'vitest'
import { decideRefundOutcome, refundVoterRewards } from './refundRequests'

describe('decideRefundOutcome', () => {
  it('waits until the required number of votes is reached', () => {
    expect(decideRefundOutcome(4, 0, 5)).toBeNull()
  })
  it('goes with the majority once there are enough votes', () => {
    expect(decideRefundOutcome(3, 2, 5)).toBe('APPROVED')
    expect(decideRefundOutcome(1, 4, 5)).toBe('REJECTED')
  })
  it('stays open on a tie', () => {
    expect(decideRefundOutcome(3, 3, 5)).toBeNull()
  })
})

describe('refundVoterRewards', () => {
  it('splits 2% of the bounty equally between the winning voters', () => {
    expect(refundVoterRewards(500, 10_000, 4)).toEqual({ pool: 10, share: 2.5 })
  })
  it('never pays out more than the treasury holds', () => {
    expect(refundVoterRewards(500, 3, 3)).toEqual({ pool: 3, share: 1 })
  })
  it('rounds shares down so the pool never exceeds what is available', () => {
    const { pool, share } = refundVoterRewards(100, 10_000, 3)
    expect(share).toBe(0.666666)
    expect(pool).toBeLessThanOrEqual(2)
  })
  it('pays nothing with no winners, no bounty or an empty treasury', () => {
    expect(refundVoterRewards(100, 10_000, 0)).toEqual({ pool: 0, share: 0 })
    expect(refundVoterRewards(0, 10_000, 3)).toEqual({ pool: 0, share: 0 })
    expect(refundVoterRewards(100, 0, 3)).toEqual({ pool: 0, share: 0 })
  })
})
