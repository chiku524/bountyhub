import { sqliteTable, text, integer, real, uniqueIndex, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// Users table
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  username: text('username').notNull().unique(),
  password: text('password').notNull(),
  tokenAccountAddress: text('token_account_address'),
  role: text('role', { enum: ['user', 'moderator', 'admin'] }).notNull().default('user'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  reputationPoints: integer('reputation_points').notNull().default(0),
  integrityScore: real('integrity_score').notNull().default(5.0),
  totalRatings: integer('total_ratings').notNull().default(0),
  // GitHub integration fields
  githubId: text('github_id').unique(),
  githubUsername: text('github_username'),
  githubAccessToken: text('github_access_token'), // AES-GCM via TOKEN_ENCRYPTION_KEY (enc:v1:…)
  githubAvatarUrl: text('github_avatar_url'),
  githubConnectedAt: integer('github_connected_at', { mode: 'timestamp' }),
});

// Profiles table
export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  firstName: text('first_name'),
  lastName: text('last_name'),
  profilePicture: text('profile_picture'),
  bio: text('bio'),
  location: text('location'),
  website: text('website'),
  facebook: text('facebook'),
  twitter: text('twitter'),
  instagram: text('instagram'),
  linkedin: text('linkedin'),
  github: text('github'),
  youtube: text('youtube'),
  tiktok: text('tiktok'),
  discord: text('discord'),
  reddit: text('reddit'),
  medium: text('medium'),
  stackoverflow: text('stackoverflow'),
  devto: text('devto'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Posts table
export const posts = sqliteTable('posts', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  authorId: text('author_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  editedAt: integer('edited_at', { mode: 'timestamp' }),
  visibilityVotes: integer('visibility_votes').notNull().default(0),
  qualityUpvotes: integer('quality_upvotes').notNull().default(0),
  qualityDownvotes: integer('quality_downvotes').notNull().default(0),
  hasBounty: integer('has_bounty', { mode: 'boolean' }).notNull().default(false),
  status: text('status', { enum: ['OPEN', 'CLOSED', 'COMPLETED'] }).notNull().default('OPEN'),
});

// Media table
export const media = sqliteTable('media', {
  id: text('id').primaryKey(),
  type: text('type').notNull(), // IMAGE, VIDEO, AUDIO
  url: text('url').notNull(),
  thumbnailUrl: text('thumbnail_url'),
  isScreenRecording: integer('is_screen_recording', { mode: 'boolean' }).notNull().default(false),
  cloudinaryId: text('cloudinary_id').notNull(),
  postId: text('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Comments table
export const comments = sqliteTable('comments', {
  id: text('id').primaryKey(),
  content: text('content').notNull(),
  authorId: text('author_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  postId: text('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  answerId: text('answer_id').references(() => answers.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  upvotes: integer('upvotes').notNull().default(0),
  downvotes: integer('downvotes').notNull().default(0),
});

// Answers table
export const answers = sqliteTable('answers', {
  id: text('id').primaryKey(),
  content: text('content').notNull(),
  authorId: text('author_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  postId: text('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  upvotes: integer('upvotes').notNull().default(0),
  downvotes: integer('downvotes').notNull().default(0),
  isAccepted: integer('is_accepted', { mode: 'boolean' }).notNull().default(false),
});

// Votes table
export const votes = sqliteTable('votes', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  postId: text('post_id').references(() => posts.id, { onDelete: 'cascade' }),
  commentId: text('comment_id').references(() => comments.id, { onDelete: 'cascade' }),
  answerId: text('answer_id').references(() => answers.id, { onDelete: 'cascade' }),
  value: integer('value').notNull(),
  voteType: text('vote_type').notNull(),
  isQualityVote: integer('is_quality_vote', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Code blocks table
export const codeBlocks = sqliteTable('code_blocks', {
  id: text('id').primaryKey(),
  language: text('language').notNull(),
  code: text('code').notNull(),
  description: text('description'),
  postId: text('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Answer code blocks table
export const answerCodeBlocks = sqliteTable('answer_code_blocks', {
  id: text('id').primaryKey(),
  language: text('language').notNull(),
  code: text('code').notNull(),
  description: text('description'),
  answerId: text('answer_id').notNull().references(() => answers.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Reputation history table
export const reputationHistory = sqliteTable('reputation_history', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  points: integer('points').notNull(),
  action: text('action').notNull(),
  referenceId: text('reference_id'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Bounties table
export const bounties = sqliteTable('bounties', {
  id: text('id').primaryKey(),
  postId: text('post_id').notNull().unique().references(() => posts.id, { onDelete: 'cascade' }),
  amount: real('amount').notNull(),
  status: text('status', { enum: ['ACTIVE', 'CLAIMED', 'REFUNDED', 'EXPIRED'] }).notNull().default('ACTIVE'),
  winnerId: text('winner_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  expiresAt: integer('expires_at', { mode: 'timestamp' }),
  signature: text('signature'),
  mintAddress: text('mint_address'),
  tokenDecimals: integer('token_decimals').notNull().default(9),
  refundLockPeriod: integer('refund_lock_period').notNull().default(24),
  firstAnswerAt: integer('first_answer_at', { mode: 'timestamp' }),
  refundReason: text('refund_reason'),
  refundPenalty: real('refund_penalty').notNull().default(0),
  communityFee: real('community_fee').notNull().default(0.05),
});

// Virtual wallets table
export const virtualWallets = sqliteTable('virtual_wallets', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  balance: real('balance').notNull().default(0),
  totalDeposited: real('total_deposited').notNull().default(0),
  totalWithdrawn: real('total_withdrawn').notNull().default(0),
  totalEarned: real('total_earned').notNull().default(0),
  totalSpent: real('total_spent').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Transaction logs table
export const transactionLogs = sqliteTable('transaction_logs', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  amount: real('amount').notNull(),
  transactionId: text('transaction_id').notNull().unique(),
  timestamp: integer('timestamp', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  status: text('status').notNull(),
  metadata: text('metadata'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// User ratings table
export const userRatings = sqliteTable('user_ratings', {
  id: text('id').primaryKey(),
  raterId: text('rater_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  ratedUserId: text('rated_user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  rating: integer('rating').notNull(),
  reason: text('reason').notNull(),
  context: text('context').notNull(),
  referenceId: text('reference_id'),
  referenceType: text('reference_type'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Integrity violations table
export const integrityViolations = sqliteTable('integrity_violations', {
  id: text('id').primaryKey(),
  reporterId: text('reporter_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  targetUserId: text('target_user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  violationType: text('violation_type').notNull(),
  description: text('description').notNull(),
  evidence: text('evidence'),
  referenceId: text('reference_id'),
  referenceType: text('reference_type'),
  status: text('status', { enum: ['PENDING', 'REVIEWED', 'RESOLVED', 'DISMISSED'] }).notNull().default('PENDING'),
  moderatorNotes: text('moderator_notes'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Integrity history table
export const integrityHistory = sqliteTable('integrity_history', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  action: text('action').notNull(),
  points: integer('points').notNull(),
  description: text('description').notNull(),
  referenceId: text('reference_id'),
  referenceType: text('reference_type'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Tags table
export const tags = sqliteTable('tags', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description'),
  color: text('color').notNull().default('#8B5CF6'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Post tags junction table
export const postTags = sqliteTable('post_tags', {
  id: text('id').primaryKey(),
  postId: text('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  tagId: text('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
});

// Bookmarks table
export const bookmarks = sqliteTable('bookmarks', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  postId: text('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Tags a user follows; drives the personal "Following" feed and bounty alerts.
export const tagFollows = sqliteTable('tag_follows', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tagId: text('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (t) => [
  uniqueIndex('tag_follows_user_tag_idx').on(t.userId, t.tagId),
  index('tag_follows_tag_idx').on(t.tagId),
]);

// Questions a user watches; watchers are notified of new answers, comments and accepted answers.
export const postWatches = sqliteTable('post_watches', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  postId: text('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (t) => [
  uniqueIndex('post_watches_user_post_idx').on(t.userId, t.postId),
  index('post_watches_post_idx').on(t.postId),
]);

// Refund requests table
export const refundRequests = sqliteTable('refund_requests', {
  id: text('id').primaryKey(),
  bountyId: text('bounty_id').notNull().references(() => bounties.id, { onDelete: 'cascade' }),
  requesterId: text('requester_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  reason: text('reason').notNull(),
  status: text('status', { enum: ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED'] }).notNull().default('PENDING'),
  communityVotes: integer('community_votes').notNull().default(0),
  requiredVotes: integer('required_votes').notNull().default(5),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
});

// Refund request votes table
export const refundRequestVotes = sqliteTable('refund_request_votes', {
  id: text('id').primaryKey(),
  refundRequestId: text('refund_request_id').notNull().references(() => refundRequests.id, { onDelete: 'cascade' }),
  voterId: text('voter_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  vote: integer('vote', { mode: 'boolean' }).notNull(),
  reason: text('reason'),
  rewardAmount: real('reward_amount').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (t) => [
  uniqueIndex('refund_request_votes_request_voter_idx').on(t.refundRequestId, t.voterId),
]);

// Reports table
export const reports = sqliteTable('reports', {
  id: text('id').primaryKey(),
  reporterId: text('reporter_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  postId: text('post_id').references(() => posts.id, { onDelete: 'cascade' }),
  commentId: text('comment_id').references(() => comments.id, { onDelete: 'cascade' }),
  answerId: text('answer_id').references(() => answers.id, { onDelete: 'cascade' }),
  reason: text('reason').notNull(),
  status: text('status', { enum: ['PENDING', 'REVIEWED', 'RESOLVED', 'DISMISSED'] }).notNull().default('PENDING'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Bounty claims table
export const bountyClaims = sqliteTable('bounty_claims', {
  id: text('id').primaryKey(),
  postId: text('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  answerId: text('answer_id').notNull().references(() => answers.id, { onDelete: 'cascade' }),
  claimantId: text('claimant_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  amount: real('amount').notNull(),
  status: text('status', { enum: ['PENDING', 'APPROVED', 'REJECTED'] }).notNull().default('PENDING'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Integrity ratings table
export const integrityRatings = sqliteTable('integrity_ratings', {
  id: text('id').primaryKey(),
  raterId: text('rater_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  postId: text('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  rating: integer('rating').notNull(),
  reason: text('reason').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Sessions table
export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  expiresAt: integer('expires_at', { mode: 'timestamp' })
});

// Password reset tokens (only a SHA-256 hash of the emailed token is stored)
export const passwordResetTokens = sqliteTable('password_reset_tokens', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
  usedAt: integer('used_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Notifications table
export const notifications = sqliteTable('notifications', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: text('type', { enum: ['comment', 'vote', 'answer', 'bounty', 'system', 'mention'] }).notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  read: integer('read', { mode: 'boolean' }).notNull().default(false),
  navigationType: text('navigation_type'),
  navigationId: text('navigation_id'),
  navigationUrl: text('navigation_url'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Notification settings table
export const notificationSettings = sqliteTable('notification_settings', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  emailNotifications: integer('email_notifications', { mode: 'boolean' }).notNull().default(true),
  pushNotifications: integer('push_notifications', { mode: 'boolean' }).notNull().default(true),
  commentNotifications: integer('comment_notifications', { mode: 'boolean' }).notNull().default(true),
  voteNotifications: integer('vote_notifications', { mode: 'boolean' }).notNull().default(true),
  bountyNotifications: integer('bounty_notifications', { mode: 'boolean' }).notNull().default(true),
  systemNotifications: integer('system_notifications', { mode: 'boolean' }).notNull().default(true),
  answerNotifications: integer('answer_notifications', { mode: 'boolean' }).notNull().default(true),
  /** Optional email digest of new answers and bounties ending soon: 'off' | 'daily' | 'weekly'. */
  digestFrequency: text('digest_frequency', { enum: ['off', 'daily', 'weekly'] }).notNull().default('off'),
  lastDigestSentAt: integer('last_digest_sent_at', { mode: 'timestamp' }),
  /** Random token used in the digest's one-click unsubscribe link. */
  digestToken: text('digest_token').unique(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Governance treasury table
export const governanceTreasury = sqliteTable('governance_treasury', {
  id: text('id').primaryKey(),
  balance: real('balance').notNull().default(0),
  totalCollected: real('total_collected').notNull().default(0),
  totalDistributed: real('total_distributed').notNull().default(0),
  lastDistributionAt: integer('last_distribution_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Governance stakes table
export const governanceStakes = sqliteTable('governance_stakes', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  amount: real('amount').notNull(),
  stakedAt: integer('staked_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  lastRewardAt: integer('last_reward_at', { mode: 'timestamp' }),
  totalRewardsEarned: real('total_rewards_earned').notNull().default(0),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Governance rewards table
export const governanceRewards = sqliteTable('governance_rewards', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  amount: real('amount').notNull(),
  rewardType: text('reward_type', { enum: ['STAKING', 'ACTIVITY', 'BOUNTY_PLACEMENT', 'BOUNTY_CLAIM', 'DAILY_LOGIN', 'GOVERNANCE_PARTICIPATION'] }).notNull(),
  description: text('description').notNull(),
  referenceId: text('reference_id'),
  referenceType: text('reference_type'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Governance activity table
export const governanceActivity = sqliteTable('governance_activity', {
  id: text('id').primaryKey(),
  activityType: text('activity_type', { enum: ['FEE_COLLECTED', 'REWARD_DISTRIBUTED', 'STAKE_ADDED', 'STAKE_REMOVED', 'TREASURY_UPDATE'] }).notNull(),
  amount: real('amount').notNull(),
  description: text('description').notNull(),
  userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
  referenceId: text('reference_id'),
  referenceType: text('reference_type'),
  metadata: text('metadata'), // JSON string for additional data
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Transparency logs table
export const transparencyLogs = sqliteTable('transparency_logs', {
  id: text('id').primaryKey(),
  logType: text('log_type', { enum: ['BOUNTY_PLACED', 'BOUNTY_CLAIMED', 'GOVERNANCE_FEE', 'REWARD_DISTRIBUTED', 'STAKE_ADDED', 'STAKE_REMOVED', 'TREASURY_UPDATE'] }).notNull(),
  amount: real('amount').notNull(),
  feeAmount: real('fee_amount').notNull().default(0),
  description: text('description').notNull(),
  userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
  referenceId: text('reference_id'),
  referenceType: text('reference_type'),
  balanceBefore: real('balance_before'),
  balanceAfter: real('balance_after'),
  treasuryBalanceBefore: real('treasury_balance_before'),
  treasuryBalanceAfter: real('treasury_balance_after'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Governance proposals table
export const governanceProposals = sqliteTable('governance_proposals', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  proposerId: text('proposer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  status: text('status', { enum: ['DRAFT', 'ACTIVE', 'PASSED', 'REJECTED', 'EXPIRED'] }).notNull().default('DRAFT'),
  startDate: integer('start_date', { mode: 'timestamp' }),
  endDate: integer('end_date', { mode: 'timestamp' }),
  requiredStake: real('required_stake').notNull().default(0),
  yesVotes: real('yes_votes').notNull().default(0),
  noVotes: real('no_votes').notNull().default(0),
  totalVotes: real('total_votes').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Governance votes table
export const governanceVotes = sqliteTable('governance_votes', {
  id: text('id').primaryKey(),
  proposalId: text('proposal_id').notNull().references(() => governanceProposals.id, { onDelete: 'cascade' }),
  voterId: text('voter_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  vote: integer('vote', { mode: 'boolean' }).notNull(), // true = yes, false = no
  votingPower: real('voting_power').notNull(),
  reason: text('reason'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Chat rooms table (GLOBAL, PRIVATE, GROUP, or POST for per-post chat)
export const chatRooms = sqliteTable('chat_rooms', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  type: text('type', { enum: ['GLOBAL', 'PRIVATE', 'GROUP', 'POST'] }).notNull().default('GLOBAL'),
  createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
  postId: text('post_id').references(() => posts.id, { onDelete: 'cascade' }),
  teamId: text('team_id').references(() => teams.id, { onDelete: 'cascade' }),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  isPublic: integer('is_public', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Teams table (hub: groups users create and join)
export const teams = sqliteTable('teams', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  createdBy: text('created_by').notNull().references(() => users.id, { onDelete: 'cascade' }),
  isPublic: integer('is_public', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Team members table
export const teamMembers = sqliteTable('team_members', {
  id: text('id').primaryKey(),
  teamId: text('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  role: text('role', { enum: ['MEMBER', 'ADMIN'] }).notNull().default('MEMBER'),
  joinedAt: integer('joined_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Team tasks table (todo/task list per team)
export const teamTasks = sqliteTable('team_tasks', {
  id: text('id').primaryKey(),
  teamId: text('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  status: text('status', { enum: ['TODO', 'IN_PROGRESS', 'DONE'] }).notNull().default('TODO'),
  createdBy: text('created_by').notNull().references(() => users.id, { onDelete: 'cascade' }),
  assignedTo: text('assigned_to').references(() => users.id, { onDelete: 'set null' }),
  dueAt: integer('due_at', { mode: 'timestamp' }),
  position: integer('position').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Chat messages table
export const chatMessages = sqliteTable('chat_messages', {
  id: text('id').primaryKey(),
  roomId: text('room_id').notNull().references(() => chatRooms.id, { onDelete: 'cascade' }),
  authorId: text('author_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  content: text('content').notNull(),
  messageType: text('message_type', { enum: ['TEXT', 'IMAGE', 'FILE', 'SYSTEM'] }).notNull().default('TEXT'),
  mediaUrl: text('media_url'),
  fileName: text('file_name'),
  fileSize: integer('file_size'),
  replyToId: text('reply_to_id'), // Will be handled in application logic
  isEdited: integer('is_edited', { mode: 'boolean' }).notNull().default(false),
  editedAt: integer('edited_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Chat room participants table
export const chatRoomParticipants = sqliteTable('chat_room_participants', {
  id: text('id').primaryKey(),
  roomId: text('room_id').notNull().references(() => chatRooms.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  role: text('role', { enum: ['MEMBER', 'MODERATOR', 'ADMIN'] }).notNull().default('MEMBER'),
  joinedAt: integer('joined_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  lastReadAt: integer('last_read_at', { mode: 'timestamp' }),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

// Chat message reactions table
export const chatMessageReactions = sqliteTable('chat_message_reactions', {
  id: text('id').primaryKey(),
  messageId: text('message_id').notNull().references(() => chatMessages.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  reaction: text('reaction').notNull(), // emoji or reaction type
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Chat message reads table
export const chatMessageReads = sqliteTable('chat_message_reads', {
  id: text('id').primaryKey(),
  messageId: text('message_id').notNull().references(() => chatMessages.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  readAt: integer('read_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// GitHub Repositories table (must be defined before bugBountyCampaigns)
export const githubRepositories = sqliteTable('github_repositories', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  githubRepoId: integer('github_repo_id').notNull(), // GitHub repository ID
  name: text('name').notNull(),
  fullName: text('full_name').notNull(), // owner/repo-name
  description: text('description'),
  url: text('url').notNull(),
  htmlUrl: text('html_url').notNull(),
  language: text('language'),
  stars: integer('stars').notNull().default(0),
  forks: integer('forks').notNull().default(0),
  isPrivate: integer('is_private', { mode: 'boolean' }).notNull().default(false),
  isFork: integer('is_fork', { mode: 'boolean' }).notNull().default(false),
  defaultBranch: text('default_branch').notNull().default('main'),
  topics: text('topics'), // JSON array of topics
  lastSyncedAt: integer('last_synced_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Bug Bounty Campaigns table
export const bugBountyCampaigns = sqliteTable('bug_bounty_campaigns', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  ownerId: text('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  repositoryId: text('repository_id').references(() => githubRepositories.id, { onDelete: 'set null' }),
  status: text('status', { enum: ['DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED'] }).notNull().default('DRAFT'),
  totalBudget: real('total_budget').notNull().default(0),
  remainingBudget: real('remaining_budget').notNull().default(0),
  // True once the budget has been held from the owner's BBUX wallet. Campaigns created
  // before escrow existed are false: their awards are charged to the owner at award time.
  budgetEscrowed: integer('budget_escrowed', { mode: 'boolean' }).notNull().default(false),
  minReward: real('min_reward').notNull().default(0),
  maxReward: real('max_reward').notNull().default(0),
  scope: text('scope'), // JSON string for scope definition
  rules: text('rules'), // JSON string for rules
  severityLevels: text('severity_levels'), // JSON string for severity definitions
  startDate: integer('start_date', { mode: 'timestamp' }),
  endDate: integer('end_date', { mode: 'timestamp' }),
  isPublic: integer('is_public', { mode: 'boolean' }).notNull().default(true),
  allowTeamBounties: integer('allow_team_bounties', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Bug Submissions table
export const bugSubmissions = sqliteTable('bug_submissions', {
  id: text('id').primaryKey(),
  campaignId: text('campaign_id').notNull().references(() => bugBountyCampaigns.id, { onDelete: 'cascade' }),
  submitterId: text('submitter_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  severity: text('severity', { enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'] }).notNull(),
  status: text('status', { enum: ['SUBMITTED', 'REVIEWING', 'VERIFIED', 'REJECTED', 'DUPLICATE', 'RESOLVED', 'AWARDED'] }).notNull().default('SUBMITTED'),
  rewardAmount: real('reward_amount'),
  githubIssueUrl: text('github_issue_url'),
  githubIssueNumber: integer('github_issue_number'),
  evidence: text('evidence'), // JSON string for evidence (screenshots, videos, etc.)
  stepsToReproduce: text('steps_to_reproduce'),
  impact: text('impact'),
  suggestedFix: text('suggested_fix'),
  verificationNotes: text('verification_notes'),
  verifiedBy: text('verified_by').references(() => users.id, { onDelete: 'set null' }),
  verifiedAt: integer('verified_at', { mode: 'timestamp' }),
  awardedAt: integer('awarded_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Bug Submission Verification Workflow table
export const bugSubmissionVerifications = sqliteTable('bug_submission_verifications', {
  id: text('id').primaryKey(),
  submissionId: text('submission_id').notNull().references(() => bugSubmissions.id, { onDelete: 'cascade' }),
  verifierId: text('verifier_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  step: text('step', { enum: ['INITIAL_REVIEW', 'REPRODUCTION', 'IMPACT_ASSESSMENT', 'VERIFICATION', 'FINAL_REVIEW'] }).notNull(),
  status: text('status', { enum: ['PENDING', 'IN_PROGRESS', 'APPROVED', 'REJECTED'] }).notNull().default('PENDING'),
  notes: text('notes'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Contributions table
export const contributions = sqliteTable('contributions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  repositoryId: text('repository_id').references(() => githubRepositories.id, { onDelete: 'set null' }),
  type: text('type', { enum: ['COMMIT', 'PULL_REQUEST', 'ISSUE', 'CODE_REVIEW', 'BUG_SUBMISSION', 'FEATURE_SUGGESTION', 'DOCUMENTATION'] }).notNull(),
  title: text('title').notNull(),
  description: text('description'),
  githubUrl: text('github_url'),
  githubId: integer('github_id'), // GitHub PR/Issue/Commit ID
  status: text('status', { enum: ['PENDING', 'APPROVED', 'MERGED', 'CLOSED', 'REJECTED'] }).notNull().default('PENDING'),
  contributionDate: integer('contribution_date', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  rewardAmount: real('reward_amount').notNull().default(0),
  points: integer('points').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Badges table
export const badges = sqliteTable('badges', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description').notNull(),
  icon: text('icon').notNull(), // Icon URL or emoji
  category: text('category', { enum: ['CONTRIBUTION', 'ACHIEVEMENT', 'COLLABORATION', 'EXPERTISE', 'COMMUNITY'] }).notNull(),
  rarity: text('rarity', { enum: ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'] }).notNull().default('COMMON'),
  requirements: text('requirements'), // JSON string for badge requirements
  points: integer('points').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// User Badges junction table
export const userBadges = sqliteTable('user_badges', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  badgeId: text('badge_id').notNull().references(() => badges.id, { onDelete: 'cascade' }),
  earnedAt: integer('earned_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  referenceId: text('reference_id'), // ID of contribution/activity that earned the badge
  referenceType: text('reference_type'), // Type of reference (contribution, campaign, etc.)
});

// Team Bounties table
export const teamBounties = sqliteTable('team_bounties', {
  id: text('id').primaryKey(),
  campaignId: text('campaign_id').notNull().references(() => bugBountyCampaigns.id, { onDelete: 'cascade' }),
  submissionId: text('submission_id').references(() => bugSubmissions.id, { onDelete: 'set null' }),
  teamName: text('team_name').notNull(),
  rewardAmount: real('reward_amount').notNull(),
  status: text('status', { enum: ['PENDING', 'ACTIVE', 'COMPLETED', 'CANCELLED'] }).notNull().default('PENDING'),
  teamMembers: text('team_members'), // JSON array of user IDs
  contributionDistribution: text('contribution_distribution'), // JSON object mapping user IDs to contribution percentages
  completedAt: integer('completed_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// GitHub Activity Feed table
export const githubActivity = sqliteTable('github_activity', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  repositoryId: text('repository_id').references(() => githubRepositories.id, { onDelete: 'set null' }),
  activityType: text('activity_type', { enum: ['COMMIT', 'PULL_REQUEST', 'PULL_REQUEST_REVIEW', 'ISSUE', 'ISSUE_COMMENT', 'FORK', 'STAR', 'RELEASE'] }).notNull(),
  title: text('title').notNull(),
  description: text('description'),
  githubUrl: text('github_url').notNull(),
  githubId: integer('github_id'), // GitHub event ID
  metadata: text('metadata'), // JSON string for additional activity data
  activityDate: integer('activity_date', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Export all tables for use in the application
export const schema = {
  users,
  profiles,
  posts,
  media,
  comments,
  answers,
  votes,
  codeBlocks,
  answerCodeBlocks,
  reputationHistory,
  bounties,
  virtualWallets,
  transactionLogs,
  userRatings,
  integrityViolations,
  integrityHistory,
  tags,
  postTags,
  bookmarks,
  refundRequests,
  refundRequestVotes,
  reports,
  bountyClaims,
  integrityRatings,
  sessions,
  notifications,
  notificationSettings,
  governanceTreasury,
  governanceStakes,
  governanceRewards,
  governanceActivity,
  transparencyLogs,
  governanceProposals,
  governanceVotes,
  chatRooms,
  chatMessages,
  chatRoomParticipants,
  chatMessageReactions,
  chatMessageReads,
  teams,
  teamMembers,
  teamTasks,
  bugBountyCampaigns,
  bugSubmissions,
  bugSubmissionVerifications,
  githubRepositories,
  contributions,
  badges,
  userBadges,
  teamBounties,
  githubActivity,
}; 