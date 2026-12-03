import { Hono } from 'hono'
import { createDb } from '../../../src/utils/db'
import { getUserIdFromSession } from '../../../src/utils/auth'
import { GovernanceService } from '../../../src/utils/governance'
import { users } from '../../../drizzle/schema'
import { eq } from 'drizzle-orm'
import { isAuthorizedCronRequest } from '../../utils/cronAuth'

interface Env {
  DB: any
  CRON_SECRET?: string
}

const app = new Hono<{ Bindings: Env }>()

/**
 * Staking payouts run hourly from the Worker's scheduled handler. This manual trigger is only for
 * an external scheduler holding CRON_SECRET or a signed-in admin. Each stake is paid at most once
 * per whole day however often it is called.
 */
app.post('/distribute-rewards', async (c) => {
  const db = createDb(c.env.DB)
  if (!isAuthorizedCronRequest(c, c.env.CRON_SECRET)) {
    const sessionId = c.get('sessionId')
    const userId = sessionId ? await getUserIdFromSession(sessionId, db) : null
    if (!userId) return c.json({ error: 'Unauthorized' }, 401)
    const [user] = await db.select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1)
    if (user?.role !== 'admin') return c.json({ error: 'Forbidden' }, 403)
  }
  const result = await GovernanceService.distributeStakingRewards(db)
  return c.json(result, result.success ? 200 : 500)
})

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

    const action = c.req.query('action')

    switch (action) {
      case 'stats': {
        const stats = await GovernanceService.getGovernanceStats(db)
        return c.json({ success: true, stats })
      }
      case 'user-stats': {
        const userStats = await GovernanceService.getUserGovernanceStats(db, userId)
        return c.json({ success: true, userStats })
      }
      case 'reward-rate': {
        const rewardRate = await GovernanceService.calculateDailyRewardRate(db)
        return c.json({ success: true, rewardRate })
      }
      case 'user-reward-rate': {
        const userRewardRate = await GovernanceService.getUserStakingRewardRate(db, userId)
        return c.json({ success: true, userRewardRate })
      }
      case 'platform-metrics': {
        const platformMetrics = await GovernanceService.getPlatformActivityMetrics(db)
        return c.json({ success: true, platformMetrics })
      }
      case 'transparency-logs': {
        const limit = parseInt(c.req.query('limit') || '50')
        const logs = await GovernanceService.getTransparencyLogs(db, limit)
        return c.json({ success: true, logs })
      }
      case 'governance-activity': {
        const activityLimit = parseInt(c.req.query('limit') || '50')
        const activity = await GovernanceService.getGovernanceActivity(db, activityLimit)
        return c.json({ success: true, activity })
      }
      default:
        return c.json({ error: 'Invalid action' }, 400)
    }
  } catch (error) {
    console.error('Governance API error:', error)
    return c.json({ error: 'Internal server error' }, 500)
  }
})

app.post(async (c) => {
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

    const { action, amount } = await c.req.json()

    switch (action) {
      case 'stake': {
        if (!amount || amount <= 0) {
          return c.json({ error: 'Invalid amount' }, 400)
        }
        const stakeResult = await GovernanceService.stakeForGovernance(db, userId, amount)
        return c.json(stakeResult)
      }
      case 'unstake': {
        if (!amount || amount <= 0) {
          return c.json({ error: 'Invalid amount' }, 400)
        }
        const unstakeResult = await GovernanceService.unstakeFromGovernance(db, userId, amount)
        return c.json(unstakeResult)
      }
      case 'distribute-rewards':
        // Moved to POST /api/governance/distribute-rewards (scheduler or admin only)
        return c.json({ error: 'Forbidden' }, 403)
      default:
        return c.json({ error: 'Invalid action' }, 400)
    }
  } catch (error) {
    console.error('Governance API error:', error)
    return c.json({ error: 'Internal server error' }, 500)
  }
})

export default app 