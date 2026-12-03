/**
 * Shared support knowledge, intent detection, and action parsing for the in-app Guide.
 * Used by the Workers AI endpoint and by the client when the API is unavailable.
 */

export type SupportAction =
  | { type: 'start_tour' }
  | { type: 'navigate'; path: string }

export type SupportChatRole = 'user' | 'assistant'

export interface SupportChatMessage {
  role: SupportChatRole
  content: string
}

export const ALLOWED_GUIDE_PATHS = new Set([
  '/',
  '/community',
  '/posts/create',
  '/wallet',
  '/chat',
  '/docs',
  '/governance',
  '/settings',
  '/profile',
  '/bug-bounty/campaigns',
  '/repositories',
  '/contributions',
  '/analytics',
  '/refund-requests',
  '/transactions',
  '/download',
  '/login',
  '/signup',
  '/privacy',
  '/terms',
])

export const SUPPORT_KNOWLEDGE = `BountyHub is a decentralized Q&A platform. Users ask questions with optional BBUX bounties, answer questions, earn rewards, and participate in governance. Production site: https://bountyhub.tech. Support email: support@bountyhub.tech.

Core product
- BBUX is an in-app virtual token. Every account gets a virtual wallet automatically. You do not need a Solana wallet for basic use.
- Create a bounty from Create Bounty in the nav (web) or Create post in the desktop sidebar, or go to /posts/create. Add a title, content, tags, optional code/media, optional BBUX amount and duration.
- Authors accept one answer to distribute the bounty. Vote on answers to build reputation.
- Posting a bounty costs the bounty plus a 5% fee (not refunded). Durations: 1, 3, 7, 14 or 30 days. When a bounty ends with answers, the asker has 3 days to accept one; after that the top net-positive answer wins, otherwise the bounty is returned. No answers: returned automatically.
- Each post has a dedicated chat room; messages are saved.
- Community (/community) is the main feed. Tabs: Following (signed in), Trending, New, Top Bounties, Unanswered. Search, tag filters, sort and advanced filters are available. Follow tags and watch questions to get notified.
- Wallet (/wallet): view BBUX balance and history. New wallets start at 0 BBUX. Buy BBUX with SOL at 1:1 (no platform fee), or earn it in-app. Withdraw BBUX as SOL to any Solana address with a 3% fee.
- Governance (/governance): stake BBUX (daily reward rate 0.05%–0.12%, paid automatically for each full day staked) and see the treasury, which the 5% bounty fee funds. Vote on refund requests.
- Refunds: the asker uses Request refund on their post while the bounty is open or in its 3-day accept window, the post has answers, and none is accepted. The community votes for 48 hours; once 5 votes are in, the majority decides. Approval returns the bounty (not the 5% fee). Winning voters split 2% of the bounty from the governance treasury. The asker and answerers can't vote. A post with answers and an open bounty can't be deleted. See /refund-requests and /docs#refund-system.
- Reputation goes up when your answers are posted, upvoted, accepted or win bounties. Integrity is the average 1–10 rating other users give you from your profile.
- Notifications: answers, votes, comments, bounty awards, bounty and refund updates, @mentions. Bell icon in the top nav. Choose types, an optional daily or weekly email digest, and pop-up alerts in Settings.
- Global chat and Team Hub (/chat): real-time chat with text, emoji, and GIFs. Team hubs have shared rooms and tasks. A purple chat bubble opens the chat sidebar (signed-in users).
- Bug bounty campaigns (/bug-bounty/campaigns): create campaigns for open-source projects, connect GitHub repos, set budgets, track submissions.
- GitHub: connect in Settings. Sync repositories (/repositories) and track contributions (/contributions).
- Desktop app: download from /download (Windows, macOS, Linux). Built with Tauri. Closing the window hides to the system tray; use the tray, dock, or taskbar to return. Command palette: ⌘K / Ctrl+K, or / when not typing.
- Command palette jumps to Community, Create post, Wallet, Chat, Docs, Settings, and more.
- Theme: light/dark toggle in the nav. Preference is remembered.
- Docs live at /docs (user guide, API, legal). Terms /privacy and /terms.

Getting started
1. Sign up with email or GitHub (/signup).
2. Complete your profile (/profile). Virtual BBUX wallet is created automatically.
3. Browse Community, then create a post or answer one.
4. Connect a Solana wallet when you are ready to deposit or withdraw.
5. Ask this Guide anytime, or email support@bountyhub.tech.

What this Guide can do
- Answer how-to questions about BountyHub.
- Start an interactive product tour when the user asks for a tour, walkthrough, or “show me around”.
- Point users to the right page (community, wallet, docs, etc.).
Do not invent features, prices, or legal advice. If unsure, say so and link /docs or support@bountyhub.tech.
Do not help with exploits, scraping, or unauthorized access.`

const TOUR_RE = /\b(tours?|walkthrough|show me around|guide me around)\b/i

export function isTourIntent(text: string): boolean {
  return TOUR_RE.test(text.trim())
}

export function normalizeGuidePath(path: string): string | null {
  const raw = path.trim()
  if (!raw.startsWith('/')) return null
  const noHash = raw.split('#')[0].split('?')[0]
  const cleaned = noHash.replace(/\/+$/, '') || '/'
  if (ALLOWED_GUIDE_PATHS.has(cleaned)) return cleaned
  return null
}

const ACTION_TAG_RE = /\[\[action:(start_tour|navigate:(\/[\w\-/#?]*))\]\]/gi

export function parseSupportActions(text: string): { reply: string; actions: SupportAction[] } {
  const actions: SupportAction[] = []
  const seen = new Set<string>()

  const reply = text
    .replace(ACTION_TAG_RE, (_full, kind: string, navPath?: string) => {
      const key = String(kind).toLowerCase()
      if (key === 'start_tour' && !seen.has('start_tour')) {
        seen.add('start_tour')
        actions.push({ type: 'start_tour' })
      } else if (key.startsWith('navigate:') && navPath) {
        const path = normalizeGuidePath(navPath)
        if (path && !seen.has(`navigate:${path}`)) {
          seen.add(`navigate:${path}`)
          actions.push({ type: 'navigate', path })
        }
      }
      return ''
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return { reply, actions }
}

interface FaqEntry {
  tests: RegExp[]
  reply: string
  actions?: SupportAction[]
}

const FAQ: FaqEntry[] = [
  {
    tests: [TOUR_RE],
    reply:
      "Let's walk through BountyHub. I'll highlight the main parts of the app — skip anytime if you already know your way around.",
    actions: [{ type: 'start_tour' }],
  },
  {
    tests: [/\b(wallet|deposit|withdraw|solana|bbux balance)\b/i],
    reply:
      'Your virtual BBUX wallet is created with your account. Open Wallet to see balance and history. You can earn BBUX in-app; connect a Solana wallet when you want to deposit or withdraw. I can take you there.',
    actions: [{ type: 'navigate', path: '/wallet' }],
  },
  {
    tests: [/\b(create|post|ask|bount(?:y|ies)|question)\b/i],
    reply:
      'Create a bounty from Create Bounty in the top nav (or Create post in the desktop sidebar). Add a title, details, tags, and optionally a BBUX bounty and duration. Authors accept one answer to pay out the bounty.',
    actions: [{ type: 'navigate', path: '/posts/create' }],
  },
  {
    tests: [/\b(chat|team hub|message|gif|emoji)\b/i],
    reply:
      'Signed-in users can open community chat from the purple bubble at the bottom-right, or go to Team Hub. Each bounty post also has its own chat room. Chat supports text, emoji, and GIFs.',
    actions: [{ type: 'navigate', path: '/chat' }],
  },
  {
    tests: [/\b(govern|stake|staking|vote|refund)\b/i],
    reply:
      'Stake BBUX on Governance for a daily reward rate. Refunds: the asker can use Request refund on their post once it has answers and none is accepted; the community votes for 48 hours and 5 votes decide by majority. See Governance and Refund requests.',
    actions: [{ type: 'navigate', path: '/governance' }],
  },
  {
    tests: [/\b(github|repositor|contribution)\b/i],
    reply:
      'Connect GitHub in Settings, then sync repositories and track contributions. You can also attach repos to bug bounty campaigns.',
    actions: [{ type: 'navigate', path: '/repositories' }],
  },
  {
    tests: [/\b(desktop|download|tauri|windows|macos|linux|tray)\b/i],
    reply:
      'The native desktop app is on the Download page (Windows, macOS, Linux). Closing the window hides BountyHub to the tray — use the tray icon or dock/taskbar to bring it back. ⌘K / Ctrl+K opens the command palette.',
    actions: [{ type: 'navigate', path: '/download' }],
  },
  {
    tests: [/\b(command palette|shortcut|ctrl\+k|⌘k|hotkey)\b/i],
    reply:
      'Press ⌘K or Ctrl+K (or / when you are not typing) to open the command palette and jump to Community, Wallet, Docs, and more.',
  },
  {
    tests: [/\b(sign ?up|register|create account|log ?in|sign ?in|github oauth)\b/i],
    reply:
      'Create an account with email or GitHub on Sign up. GitHub also lets you connect repositories later from Settings.',
    actions: [{ type: 'navigate', path: '/signup' }],
  },
  {
    tests: [/\b(docs|documentation|help article|user guide)\b/i],
    reply:
      'In-app docs cover the user guide, API, refunds, and legal. You can also email support@bountyhub.tech.',
    actions: [{ type: 'navigate', path: '/docs' }],
  },
  {
    tests: [/\b(bug bounty campaign|security campaign)\b/i],
    reply:
      'Bug bounty campaigns let maintainers fund security work on open-source repos. Browse campaigns or create one after you connect GitHub.',
    actions: [{ type: 'navigate', path: '/bug-bounty/campaigns' }],
  },
]

export function matchFaqFallback(message: string): { reply: string; actions: SupportAction[] } | null {
  const text = message.trim()
  if (!text) return null
  for (const entry of FAQ) {
    if (entry.tests.some((re) => re.test(text))) {
      return { reply: entry.reply, actions: entry.actions ?? [] }
    }
  }
  return null
}

export function defaultUnknownReply(): string {
  return 'I can help with BountyHub: bounties, wallet, chat, governance, the desktop app, and a product tour. Try asking “How do bounties work?” or “Give me a tour”. For anything I cannot answer, see /docs or email support@bountyhub.tech.'
}

export function mergeActions(primary: SupportAction[], extra: SupportAction[]): SupportAction[] {
  const out: SupportAction[] = []
  const seen = new Set<string>()
  for (const action of [...primary, ...extra]) {
    const key = action.type === 'navigate' ? `navigate:${action.path}` : action.type
    if (seen.has(key)) continue
    seen.add(key)
    out.push(action)
  }
  return out
}

export function localGuideResponse(message: string): { reply: string; actions: SupportAction[] } {
  const faq = matchFaqFallback(message)
  if (faq) return faq
  if (isTourIntent(message)) {
    return {
      reply:
        "Let's walk through BountyHub. I'll highlight the main parts of the app — skip anytime if you already know your way around.",
      actions: [{ type: 'start_tour' }],
    }
  }
  return { reply: defaultUnknownReply(), actions: [] }
}

export interface GuideFollowUp {
  label: string
  prompt: string
}

const DEFAULT_FOLLOW_UPS: GuideFollowUp[] = [
  { label: 'How do bounties work?', prompt: 'How do bounties work?' },
  { label: 'Wallet & BBUX', prompt: 'How do I use my wallet?' },
  { label: 'Take a tour', prompt: 'Give me a tour of the app' },
]

/**
 * 2–3 short follow-up chips after a Guide answer, biased by the last user message.
 */
export function guideFollowUps(userMessage: string): GuideFollowUp[] {
  const text = userMessage.trim().toLowerCase()
  const picks: GuideFollowUp[] = []
  const push = (item: GuideFollowUp) => {
    if (picks.some((p) => p.prompt === item.prompt)) return
    if (text && item.prompt.toLowerCase() === text) return
    picks.push(item)
  }

  if (/\b(bount(?:y|ies)|answer|accept|reward)\b/.test(text)) {
    push({ label: 'Create a bounty', prompt: 'How do I create a bounty?' })
    push({ label: 'Wallet & payouts', prompt: 'How do payouts work in my wallet?' })
    push({ label: 'Refunds', prompt: 'How do bounty refunds work?' })
  } else if (/\b(wallet|deposit|withdraw|bbux|solana|payout)\b/.test(text)) {
    push({ label: 'Deposit SOL', prompt: 'How do I deposit SOL for BBUX?' })
    push({ label: 'Withdraw', prompt: 'How do I withdraw BBUX?' })
    push({ label: 'Bounties', prompt: 'How do bounties work?' })
  } else if (/\b(chat|team hub|gif|message)\b/.test(text)) {
    push({ label: 'Open Team Hub', prompt: 'Where is Team Hub?' })
    push({ label: 'Post chat rooms', prompt: 'How does post chat work?' })
    push({ label: 'Wallet', prompt: 'How do I use my wallet?' })
  } else if (/\b(tour|walkthrough|show me around)\b/.test(text)) {
    push({ label: 'Bounties', prompt: 'How do bounties work?' })
    push({ label: 'Wallet', prompt: 'How do I use my wallet?' })
    push({ label: 'Docs', prompt: 'Where is the documentation?' })
  } else if (/\b(docs|help|support)\b/.test(text)) {
    push({ label: 'Bounties', prompt: 'How do bounties work?' })
    push({ label: 'Contact support', prompt: 'How do I contact support?' })
    push({ label: 'Take a tour', prompt: 'Give me a tour of the app' })
  } else {
    for (const item of DEFAULT_FOLLOW_UPS) push(item)
  }

  while (picks.length < 2) {
    for (const item of DEFAULT_FOLLOW_UPS) {
      push(item)
      if (picks.length >= 3) break
    }
    break
  }

  return picks.slice(0, 3)
}
