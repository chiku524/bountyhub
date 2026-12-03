import { useEffect, useMemo, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { FiMessageSquare, FiMail } from 'react-icons/fi'
import { PageMetadata } from '../components/PageMetadata'

/*
 * Every number on this page comes from the code. If you change one of these rules, update the
 * docs in the same PR:
 * - Bounty fee (5%): src/utils/bountyFee.ts
 * - Bounty duration (1–30 days, presets) and the post edit limit: functions/api/posts/index.ts, src/pages/CreatePost.tsx
 * - Expiry, 3-day accept window and auto-award: functions/utils/expireBounties.ts
 * - Refund requests (48 h vote, 5 votes, 2% voter pool): functions/utils/refundRequests.ts, functions/api/refund-requests.ts
 * - Withdrawal fee (3%) and deposits: functions/api/wallet/
 * - Staking rates: src/utils/governance.ts
 * - Reputation points: src/utils/reputation.ts
 */

const SECTIONS = [
  { id: 'overview', label: 'Overview', group: 'Start here' },
  { id: 'getting-started', label: 'Getting Started', group: 'Start here' },
  { id: 'bounties', label: 'Questions & Bounties', group: 'Using BountyHub' },
  { id: 'refund-system', label: 'Refunds', group: 'Using BountyHub' },
  { id: 'wallet', label: 'Wallet & BBUX', group: 'Using BountyHub' },
  { id: 'governance', label: 'Governance & Staking', group: 'Using BountyHub' },
  { id: 'reputation', label: 'Reputation & Integrity', group: 'Using BountyHub' },
  { id: 'community', label: 'Community Feed', group: 'Using BountyHub' },
  { id: 'chat', label: 'Chat & Team Hub', group: 'Using BountyHub' },
  { id: 'notifications', label: 'Notifications', group: 'Using BountyHub' },
  { id: 'bug-bounty', label: 'Bug Bounties & GitHub', group: 'Using BountyHub' },
  { id: 'desktop', label: 'Desktop App & Shortcuts', group: 'Using BountyHub' },
  { id: 'developer-guide', label: 'Developer Guide', group: 'For developers' },
  { id: 'api-reference', label: 'API Reference', group: 'For developers' },
  { id: 'deployment', label: 'Deployment', group: 'For developers' },
  { id: 'legal', label: 'Legal', group: 'More' },
  { id: 'need-help', label: 'Need Help?', group: 'More' },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

/** Section ids from earlier versions of this page, so old links still land somewhere useful. */
const LEGACY_SECTION_IDS: Record<string, SectionId> = {
  'platform-features': 'overview',
  'user-guide': 'getting-started',
  'ux-interface': 'desktop',
}

const DEFAULT_SECTION: SectionId = 'overview'

const SECTION_IDS = SECTIONS.map((s) => s.id) as readonly string[]

function resolveSection(id: string): SectionId {
  if (SECTION_IDS.includes(id)) return id as SectionId
  return LEGACY_SECTION_IDS[id] ?? DEFAULT_SECTION
}

const cardClass = 'bg-white dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 p-5 @sm/main:p-6'
const bodyClass = 'text-neutral-600 dark:text-neutral-400 text-sm leading-relaxed'
const linkClass = 'text-indigo-600 dark:text-indigo-400 hover:underline'

function Section({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <>
      <h1 className="text-2xl font-bold text-neutral-900 dark:text-white mb-2">{title}</h1>
      {intro && <p className={`${bodyClass} mb-5 max-w-3xl`}>{intro}</p>}
      <div className="space-y-4">{children}</div>
    </>
  )
}

function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className={cardClass}>
      {title && <h2 className="text-lg font-semibold text-neutral-900 dark:text-white mb-2">{title}</h2>}
      <div className="space-y-3">{children}</div>
    </div>
  )
}

function P({ children }: { children: ReactNode }) {
  return <p className={bodyClass}>{children}</p>
}

function List({ items, ordered = false }: { items: ReactNode[]; ordered?: boolean }) {
  const cls = `${ordered ? 'list-decimal' : 'list-disc'} pl-5 space-y-1.5 ${bodyClass}`
  const children = items.map((item, i) => <li key={i}>{item}</li>)
  return ordered ? <ol className={cls}>{children}</ol> : <ul className={cls}>{children}</ul>
}

function Code({ children }: { children: ReactNode }) {
  return <code className="bg-neutral-100 dark:bg-neutral-700 px-1 py-0.5 rounded text-[0.8125rem] break-words">{children}</code>
}

function In({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={linkClass}>
      {children}
    </Link>
  )
}

function Table({ head, rows }: { head: [string, string]; rows: Array<[ReactNode, ReactNode]> }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-neutral-200 dark:border-neutral-700 text-left text-neutral-900 dark:text-white">
            <th className="py-2 pr-4 font-semibold">{head[0]}</th>
            <th className="py-2 font-semibold">{head[1]}</th>
          </tr>
        </thead>
        <tbody className="text-neutral-600 dark:text-neutral-400">
          {rows.map(([a, b], i) => (
            <tr key={i} className="border-b border-neutral-100 dark:border-neutral-700/60 last:border-0 align-top">
              <td className="py-2 pr-4">{a}</td>
              <td className="py-2">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function SectionContent({ id }: { id: SectionId }) {
  switch (id) {
    case 'overview':
      return (
        <Section
          title="Overview"
          intro="BountyHub is a question-and-answer platform where you can put a reward on your question. Ask with a bounty in BBUX, the platform's token, and the person whose answer solves it gets paid."
        >
          <Card title="How it works in one minute">
            <List
              ordered
              items={[
                'Sign up. Every account gets a BBUX wallet automatically, starting at 0 BBUX.',
                'Ask a question. Optionally add a BBUX bounty and choose how long it runs.',
                'People answer, vote, and talk it through in the post’s chat room.',
                'You accept the answer that helped, and its author receives the bounty.',
                'If nobody solves it, the bounty is returned or the community decides on a refund. See Refunds.',
              ]}
            />
          </Card>
          <Card title="Fees and key numbers">
            <Table
              head={['What', 'Rule']}
              rows={[
                ['Posting a bounty', '5% fee on top of the bounty, paid into the governance treasury. It is never refunded.'],
                ['Withdrawing BBUX to SOL', '3% fee, deducted from the amount you withdraw.'],
                ['Depositing SOL', 'No platform fee. 1 SOL buys 1 BBUX. Solana network fees still apply.'],
                ['Bounty duration', '1, 3, 7, 14 or 30 days.'],
                ['Accepting after a bounty ends', 'You have 3 days to accept an answer.'],
                ['Refund vote', '48 hours, at least 5 votes, decided by majority.'],
                ['Refund voter reward', 'Voters on the winning side split 2% of the bounty.'],
              ]}
            />
          </Card>
          <Card title="What else is here">
            <List
              items={[
                <>A <In to="/community">community feed</In> with tags you can follow and questions you can watch.</>,
                <>Real-time <In to="/chat">chat</In>: global chat, a chat room on every post, and Team Hub for groups.</>,
                <><In to="/governance">Governance</In>: stake BBUX and vote on refund requests.</>,
                <><In to="/bug-bounty/campaigns">Bug bounty campaigns</In> for open-source projects, with GitHub integration.</>,
                <>A desktop app for Windows, macOS and Linux on the <In to="/download">Download</In> page.</>,
                <>Guide, the in-app assistant: the help button at the bottom-right answers questions and gives a product tour.</>,
              ]}
            />
          </Card>
        </Section>
      )

    case 'getting-started':
      return (
        <Section title="Getting Started">
          <Card title="Create an account">
            <P>
              <In to="/signup">Sign up</In> with an email, username and password, or continue with GitHub. If you forget your password, use{' '}
              <In to="/forgot-password">Forgot password</In>. The reset link is emailed to you, works once, and expires after an hour.
              Resetting signs you out everywhere.
            </P>
          </Card>
          <Card title="Set up your profile">
            <P>
              In <In to="/settings">Settings</In> you can add your name, bio, location, website and social links, upload a profile picture,
              change your password, connect GitHub, and choose your notification and theme preferences.
            </P>
            <P>
              Your profile page shows your reputation, integrity score, posts and activity. Other people can see it at{' '}
              <Code>bountyhub.tech/your-username</Code>. Your bookmarks are only visible to you under Profile.
            </P>
          </Card>
          <Card title="Get BBUX">
            <P>
              New wallets start at 0 BBUX. You can ask and answer questions without any BBUX. To post a bounty, either earn BBUX
              by answering bounty questions and voting on refunds, or buy it with SOL on the <In to="/wallet">Wallet</In> page.
              See <a href="#wallet" className={linkClass}>Wallet &amp; BBUX</a>.
            </P>
          </Card>
          <Card title="First steps">
            <List
              ordered
              items={[
                <>Browse the <In to="/community">Community</In> feed and follow a few tags you know about.</>,
                'Answer a question you can help with, or ask your own.',
                'Open Guide (bottom-right) and say “give me a tour” for a walkthrough of the app.',
              ]}
            />
          </Card>
        </Section>
      )

    case 'bounties':
      return (
        <Section title="Questions & Bounties">
          <Card title="Asking a question">
            <P>
              Click <strong>Create Bounty</strong> in the top bar (or <strong>Create post</strong> in the desktop app's sidebar). Add a
              title and details (Markdown is supported), at least one tag, and optionally code blocks, images or videos (up to 10 MB each),
              or a screen recording. Your draft is saved on your device until you post it.
            </P>
            <P>
              To add a bounty, turn it on, enter an amount and pick a duration of 1, 3, 7, 14 or 30 days. Posting takes the bounty plus a
              5% fee from your wallet, so a 100 BBUX bounty costs 105 BBUX. The fee goes to the governance treasury and is not refunded.
            </P>
          </Card>
          <Card title="Editing and deleting your question">
            <List
              items={[
                'You can edit your question once every 24 hours.',
                'You can delete it while nobody has answered. If it has a bounty, the bounty comes back to your wallet (the 5% fee does not).',
                'Once someone has answered and the bounty is still open, the question can’t be deleted. Accept an answer, or use Request refund.',
              ]}
            />
          </Card>
          <Card title="Answering">
            <P>
              Open a question and write your answer. You can use Markdown and @mention people. You can edit your answer, and delete it
              until it has been accepted. Upvote answers that help and downvote ones that don't. You can't accept or be paid for an answer
              on your own question.
            </P>
          </Card>
          <Card title="Accepting an answer">
            <P>
              As the asker, click accept on the answer that solved your problem. You can accept one answer per question, and it's final.
              The answer's author receives the full bounty, plus a 1% bonus from the platform, and earns reputation.
            </P>
          </Card>
          <Card title="When a bounty ends">
            <P>BountyHub checks for ended bounties every hour.</P>
            <List
              items={[
                <><strong>No answers:</strong> the bounty is returned to your wallet.</>,
                <><strong>Has answers:</strong> you get a notification and have 3 days to accept one. Accepting during this window still pays the bounty.</>,
                <><strong>Nothing accepted after 3 days:</strong> the answer with the highest score (upvotes minus downvotes) wins, as long as its score is above zero. Ties go to the earlier answer. If no answer has a positive score, the bounty is returned to you.</>,
                <>If you opened a refund request, the bounty isn't awarded automatically while the vote is running.</>,
              ]}
            />
          </Card>
          <Card title="Following a question">
            <P>
              Use <strong>Watch</strong> on a question to be notified about new answers and when an answer is accepted. Bookmark it to
              find it later, or use Share to copy its link. Each question also has its own chat room. See{' '}
              <a href="#chat" className={linkClass}>Chat &amp; Team Hub</a>.
            </P>
          </Card>
        </Section>
      )

    case 'refund-system':
      return (
        <Section
          title="Refunds"
          intro="If your question got answers but none of them solved your problem, you can ask the community to return your bounty. The community votes, and the majority decides."
        >
          <Card title="When you can request a refund">
            <List
              items={[
                'You asked the question. Only the asker can request a refund.',
                'The bounty is still open, or has ended and is within its 3-day accept window.',
                'The question has at least one answer, and no answer has been accepted.',
                'There isn’t already an open request for this bounty, and the community hasn’t rejected one before.',
              ]}
            />
            <P>
              If nobody has answered, you don't need a refund: delete the question and the bounty comes back to your wallet straight away.
            </P>
          </Card>
          <Card title="How to request one">
            <List
              ordered
              items={[
                <>Open your question and click <strong>Request refund</strong>.</>,
                'Explain why the answers didn’t solve your problem (20 to 2,000 characters). Voters read this.',
                <>Your request appears on the <In to="/refund-requests">Refund Requests</In> page, and voting opens for 48 hours.</>,
              ]}
            />
          </Card>
          <Card title="How the vote is decided">
            <List
              items={[
                'Once at least 5 votes are in, the side with more votes wins. A tie stays open until the next vote breaks it.',
                'Approved: the bounty is returned to your wallet. The 5% fee you paid when posting is not.',
                'Rejected: the bounty continues as normal. You can still accept an answer, and you can’t request another refund for it.',
                'No decision within 48 hours: the request expires, the bounty continues as normal, and you can request again.',
                'If you accept an answer while the vote is running, the answer’s author is paid and an approval later returns nothing.',
              ]}
            />
          </Card>
          <Card title="Voting on refund requests">
            <P>
              Anyone signed in can vote on the <In to="/refund-requests">Refund Requests</In> page, except the asker and anyone who answered
              that question. Each person votes once, approve or reject, with at least 20 characters of reasoning.
            </P>
            <P>
              When a request is decided, the voters on the winning side split 2% of the bounty in BBUX, paid from the governance treasury.
              If the treasury holds less than that, they split what it has. Expired requests pay nobody.
            </P>
          </Card>
        </Section>
      )

    case 'wallet':
      return (
        <Section
          title="Wallet & BBUX"
          intro="BBUX is the token you use for bounties on BountyHub. Your BBUX wallet is created with your account. You only need a Solana wallet to buy BBUX with SOL or to cash out."
        >
          <Card title="Ways to get BBUX">
            <List
              items={[
                'Have your answer accepted, or win a bounty automatically: you get the bounty plus a 1% bonus.',
                'Vote on the winning side of a refund request.',
                'Buy BBUX with SOL, at 1 SOL to 1 BBUX.',
              ]}
            />
          </Card>
          <Card title="Buying BBUX with SOL">
            <P>On the <In to="/wallet">Wallet</In> page, open Buy BBUX and choose one of two ways:</P>
            <List
              items={[
                <><strong>Direct deposit:</strong> connect a Solana wallet such as Phantom or Solflare, enter an amount and approve the transfer. The BBUX arrives once the transaction is confirmed.</>,
                <><strong>Manual deposit:</strong> enter an amount, send exactly that much SOL to the platform address shown, then paste the transaction signature and click Confirm Deposit. Confirm within 24 hours, or the deposit request expires.</>,
              ]}
            />
            <P>The minimum deposit is 0.001 SOL.</P>
          </Card>
          <Card title="Withdrawing BBUX as SOL">
            <P>
              Open Sell BBUX, enter an amount and the Solana address to send to, then review and confirm. A 3% fee is deducted, so
              withdrawing 100 BBUX sends you 97 SOL. On-chain transfers can't be reversed, so double-check the address. If the transfer
              fails, your BBUX is returned to your wallet.
            </P>
          </Card>
          <Card title="Balance and history">
            <P>
              The Wallet page shows your balance, total earned and total spent, and recent transactions. The full list, with each
              transaction's status, is on the <In to="/transactions">Transactions</In> page.
            </P>
          </Card>
        </Section>
      )

    case 'governance':
      return (
        <Section
          title="Governance & Staking"
          intro="The governance treasury is funded by the 5% fee on every bounty. It pays refund voters, and the Governance page shows where every BBUX goes."
        >
          <Card title="Staking">
            <P>
              On the <In to="/governance">Governance</In> page you can stake BBUX from your wallet and unstake it at any time. Staked BBUX
              earns a daily reward rate, shown on the page with its breakdown:
            </P>
            <List
              items={[
                'Base rate of 0.05% per day.',
                'Up to +0.02% when a lot of bounties were posted in the last 30 days.',
                '+0.01% when the treasury holds more than 100,000 BBUX.',
                '+0.02% for you if you’re active in governance.',
                'Up to −0.03% when more than 100,000 BBUX is staked in total.',
                'Capped at 0.12% per day.',
              ]}
            />
            <P>
              Rewards are paid into your wallet automatically, in BBUX, for each full day your BBUX has been staked. Payouts are checked
              every hour. When you stake more or unstake, you're first paid for the full days earned so far, and the new amount starts
              earning from that moment. A partial day isn't paid at that point.
            </P>
          </Card>
          <Card title="Voting">
            <P>
              Governance voting is on refund requests. See <a href="#refund-system" className={linkClass}>Refunds</a> for who can vote and
              how voters are rewarded.
            </P>
          </Card>
          <Card title="Transparency">
            <P>
              The Governance page shows the total staked, the treasury balance, and how much has been collected and paid out. Its
              transparency log and activity feed list every fee, reward and stake as it happens.
            </P>
          </Card>
        </Section>
      )

    case 'reputation':
      return (
        <Section title="Reputation & Integrity">
          <Card title="Reputation">
            <P>Reputation is a running score on your profile that shows how helpful you've been. It changes when:</P>
            <Table
              head={['Action', 'Points']}
              rows={[
                ['Your answer earns a bounty', '+50'],
                ['Your answer is accepted', '+15'],
                ['You post an answer', '+5'],
                ['Your question or answer is upvoted', '+2'],
                ['Your question or answer is downvoted', '−1'],
              ]}
            />
          </Card>
          <Card title="Integrity">
            <P>
              Integrity is how other people rate working with you. On someone's profile, click <strong>Rate User</strong>, choose what
              the rating is about (such as Answer Quality or Communication), give a score from 1 to 10 and a short reason. Your
              integrity score is the average of the ratings you've received. You can't rate yourself.
            </P>
          </Card>
        </Section>
      )

    case 'community':
      return (
        <Section title="Community Feed">
          <Card title="Finding questions">
            <P>The <In to="/community">Community</In> page has these tabs:</P>
            <List
              items={[
                <><strong>Following</strong> (signed in): questions in tags you follow and questions you watch.</>,
                <><strong>Trending</strong>: questions with a lot of recent activity.</>,
                <><strong>New</strong>: newest questions first.</>,
                <><strong>Top Bounties</strong>: open questions with the highest bounties.</>,
                <><strong>Unanswered</strong>: open questions nobody has answered yet.</>,
              ]}
            />
            <P>
              Search by keyword, filter by tag, or open Filters to narrow by status, date and bounty and to change the sort order. Switch
              between list, grid and gallery layouts. The tab, search and tags are kept in the page address, so you can share the view
              or come back to it.
            </P>
          </Card>
          <Card title="Following tags and watching questions">
            <P>
              Follow a tag to add its questions to your Following tab and to be notified when a question with a bounty is posted in it.
              Watch a single question from its page to hear about new answers and the accepted answer.
            </P>
          </Card>
          <Card title="Platform stats">
            <P>
              The <In to="/analytics">Analytics</In> page shows platform-wide statistics.
            </P>
          </Card>
        </Section>
      )

    case 'chat':
      return (
        <Section title="Chat & Team Hub">
          <Card title="Global chat">
            <P>
              When you're signed in, the chat bubble at the bottom-right opens the community chat in a sidebar. Messages arrive in real
              time and support emoji and GIFs.
            </P>
          </Card>
          <Card title="Post chat rooms">
            <P>
              Every question has its own chat room on its page, for quick back-and-forth with the asker and other people answering.
              Messages are saved, so the conversation stays with the question.
            </P>
          </Card>
          <Card title="Team Hub">
            <P>
              <In to="/chat">Team Hub</In> is for working in groups. Create a team or join an existing one. Each team has its own chat and
              a task list where you add tasks and move them from To do to In progress to Done. You can also create chat rooms, public or
              private.
            </P>
          </Card>
          <Card title="@mentions">
            <P>
              Type <Code>@</Code> and a username in any chat or answer to mention someone. They get a notification that links straight to the
              message. In private rooms and team chats, only members are notified.
            </P>
          </Card>
        </Section>
      )

    case 'notifications':
      return (
        <Section title="Notifications">
          <Card title="The bell">
            <P>
              The bell in the top bar (or the desktop sidebar) shows your notifications and an unread count. Click one to go to it, mark
              them read one at a time or all at once, or delete them.
            </P>
          </Card>
          <Card title="Choosing what you're notified about">
            <P>In <In to="/settings">Settings</In>, turn each type on or off:</P>
            <List
              items={[
                'New answers to your questions',
                'Bounty payouts to you',
                'Comments on your posts',
                'Votes on your posts',
                'Bounty status updates: your bounty ended, was returned, or was awarded automatically',
              ]}
            />
            <P>
              Bounty status updates also cover refund request results and refund voter rewards. Mentions are always sent.
            </P>
          </Card>
          <Card title="Email digest">
            <P>
              Optionally get a daily or weekly email with new answers to your questions and bounties that are about to end. Daily digests
              go out in the afternoon (UTC); weekly ones on Mondays. Nothing is sent when there's nothing new. Every digest has a one-click
              unsubscribe link.
            </P>
          </Card>
          <Card title="Pop-up alerts">
            <P>
              Turn on pop-up alerts in Settings to see notifications as browser or system alerts, using the types you chose above. Your
              browser or operating system must allow notifications from BountyHub.
            </P>
          </Card>
        </Section>
      )

    case 'bug-bounty':
      return (
        <Section title="Bug Bounties & GitHub">
          <Card title="Connecting GitHub">
            <P>
              Connect GitHub in <In to="/settings">Settings</In> (or sign up with it). You can then sync your repositories on the{' '}
              <In to="/repositories">Repositories</In> page and track your open-source work on the <In to="/contributions">Contributions</In>{' '}
              page.
            </P>
          </Card>
          <Card title="Running a campaign">
            <P>
              A campaign lets a project owner pay BBUX to people who report bugs. Go to{' '}
              <In to="/bug-bounty/campaigns">Bug Bounties</In> and create one with a title, description, an optional linked repository, a
              total budget, a minimum and maximum reward per bug, and optional dates and scope.
            </P>
            <List
              items={[
                'The whole budget is taken from your BBUX wallet when you create the campaign and held for it.',
                'Save it as a draft or make it active straight away. Drafts are only visible to you, and deleting a draft returns its budget to your wallet.',
                <>Manage the campaign from its page: <strong>Activate</strong> a draft, <strong>Pause</strong> and <strong>Resume</strong> it, or <strong>Complete</strong> or <strong>Cancel</strong> it. Only active campaigns accept reports. A campaign can be activated only if its budget covers at least one minimum reward.</>,
                'You can edit the campaign while it’s open. Raising or lowering the budget moves the difference between your wallet and the campaign.',
                'Completing or cancelling is final: whatever is left of the budget comes back to your wallet.',
              ]}
            />
          </Card>
          <Card title="Reviewing and awarding reports">
            <P>
              Open a report from your campaign's list. Leave notes for the reporter and move it through Start review, Mark verified, Mark
              resolved, Duplicate or Reject. To pay it, enter an award within your reward range and the remaining budget. The reporter is
              paid from the held budget, and an award is final.
            </P>
          </Card>
          <Card title="Reporting a bug">
            <P>
              Open an active campaign and click submit. Describe the bug, choose a severity (Critical, High, Medium, Low or Info), and add
              steps to reproduce, the impact, and a suggested fix if you have one. You can't report on your own campaign.
            </P>
            <P>
              The details of a report are visible only to you, the campaign owner and admins. Everyone else sees that a report exists,
              with its severity, status and award. Your report page shows the owner's notes, its review history and any award.
            </P>
          </Card>
        </Section>
      )

    case 'desktop':
      return (
        <Section title="Desktop App & Shortcuts">
          <Card title="Desktop app">
            <P>
              Download BountyHub for Windows, macOS or Linux from the <In to="/download">Download</In> page. It's the same BountyHub,
              in its own window.
            </P>
            <List
              items={[
                'Closing the window keeps BountyHub running in the tray so alerts still arrive. Turn this off in Settings to quit on close.',
                'The tray icon, dock or taskbar shows your unread count.',
                'The app checks for updates while it’s open. You can also check from Settings.',
              ]}
            />
          </Card>
          <Card title="Keyboard shortcuts">
            <Table
              head={['Keys', 'Action']}
              rows={[
                ['⌘/Ctrl + K', 'Open the command palette to search and jump anywhere'],
                [<Code key="slash">/</Code>, 'Open the command palette when you’re not typing'],
                ['⌘/Ctrl + ,', 'Open Settings (desktop app)'],
                ['⌘/Ctrl + Q', 'Quit BountyHub (desktop app)'],
              ]}
            />
          </Card>
          <Card title="Guide">
            <P>
              The help button at the bottom-right opens Guide, the in-app assistant. Ask it how anything works, or say "give me a tour" to
              walk through the app. It's also in the command palette as Ask Guide.
            </P>
          </Card>
          <Card title="Theme">
            <P>Switch between light and dark from the top bar or in Settings. Your choice is remembered.</P>
          </Card>
        </Section>
      )

    case 'developer-guide':
      return (
        <Section title="Developer Guide" intro="BountyHub is open source. These notes help you run it locally and find your way around the code.">
          <Card title="Tech stack">
            <List
              items={[
                'Frontend: React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 7',
                'API: Hono 4 on Cloudflare Workers, Drizzle ORM, Cloudflare D1 (SQLite)',
                'Real-time chat: WebSockets on Durable Objects',
                'Auth: session cookies, with optional GitHub OAuth',
                'Wallet: Solana Web3.js and wallet adapters',
                'Desktop: Tauri 2 (Windows, macOS, Linux)',
              ]}
            />
          </Card>
          <Card title="Running locally">
            <P>
              Requires Node.js 20 or later. Clone the repository, run <Code>npm install</Code>, copy <Code>.env.example</Code> to{' '}
              <Code>.env.local</Code>, then run <Code>npm run dev:full</Code>. That starts the API on port 8788 and the frontend on 5173.
            </P>
          </Card>
          <Card title="Project layout">
            <List
              items={[
                <><Code>src/</Code>: the React app (pages, components, contexts, utils)</>,
                <><Code>functions/</Code>: the API, Durable Objects and scheduled jobs</>,
                <><Code>drizzle/</Code>: database schema and migrations</>,
                <><Code>src-tauri/</Code>: the desktop app</>,
                <><Code>docs/ESSENTIALS.md</Code>: maintainer overview and environment variables</>,
              ]}
            />
          </Card>
        </Section>
      )

    case 'api-reference':
      return (
        <Section title="API Reference">
          <Card title="Base URL">
            <P>
              Production: <Code>https://api.bountyhub.tech</Code>. Local development: <Code>http://localhost:8788</Code>.
            </P>
          </Card>
          <Card title="Authentication">
            <P>
              The API uses cookie sessions, so send requests with <Code>credentials: 'include'</Code>. Log in or sign up through{' '}
              <Code>/api/auth</Code>, or start GitHub sign-in at <Code>/api/auth/github</Code>. Protected routes return 401 without a valid
              session.
            </P>
          </Card>
          <Card title="Routes">
            <Table
              head={['Path', 'What it covers']}
              rows={[
                [<Code key="a">/api/auth</Code>, 'Sign up, log in, log out, current user, password change and reset, GitHub'],
                [<Code key="b">/api/posts</Code>, 'Questions, answers, accepting, votes, post chat'],
                [<Code key="c">/api/refund-requests</Code>, 'Create refund requests, list them, vote'],
                [<Code key="d">/api/wallet</Code>, 'Balance, transactions, deposits, withdrawals'],
                [<Code key="e">/api/governance</Code>, 'Staking, reward rates, treasury stats, transparency logs'],
                [<Code key="f">/api/notifications</Code>, 'List, unread count, mark read, delete, preferences'],
                [<Code key="g">/api/follows</Code>, 'Follow tags and watch questions'],
                [<Code key="h">/api/bookmarks</Code>, 'Bookmarked questions'],
                [<Code key="i">/api/users</Code>, 'Public profiles and username search'],
                [<Code key="j">/api/profile</Code>, 'Your profile and profile picture'],
                [<Code key="k">/api/integrity</Code>, 'Integrity ratings'],
                [<Code key="l">/api/chat</Code>, <>Chat rooms and messages; WebSocket at <Code>/api/chat/ws</Code></>],
                [<Code key="m">/api/teams</Code>, 'Team Hub teams and tasks'],
                [<Code key="n">/api/bug-bounty</Code>, 'Campaigns and submissions'],
                [<Code key="o">/api/github</Code>, 'Repository sync'],
                [<Code key="p">/api/contributions</Code>, 'Contribution tracking'],
                [<Code key="q">/api/media</Code>, 'Upload and serve attachments'],
                [<Code key="r">/api/tags</Code>, 'Tags'],
                [<Code key="s">/api/stats</Code>, 'Platform statistics'],
                [<Code key="t">/api/support-ai</Code>, 'The in-app Guide'],
                [<Code key="u">/api/releases/latest</Code>, 'Desktop download metadata'],
              ]}
            />
            <P>
              Requests and responses are JSON. Errors return an <Code>error</Code> message, sometimes with a <Code>details</Code> field.
            </P>
          </Card>
        </Section>
      )

    case 'deployment':
      return (
        <Section title="Deployment">
          <Card title="Frontend">
            <P>
              Cloudflare Pages serves <Code>bountyhub.tech</Code> and deploys automatically on every push to <Code>main</Code>. Build
              with <Code>npm run build</Code>.
            </P>
          </Card>
          <Card title="API">
            <P>
              Cloudflare Workers serves <Code>api.bountyhub.tech</Code>. Deploy with <Code>npm run deploy:workers</Code> whenever the API,
              migrations or Worker config change. Apply database migrations with <Code>wrangler d1 migrations apply</Code>, and set secrets
              (session, GitHub OAuth and so on) with <Code>wrangler secret put</Code>.
            </P>
          </Card>
          <Card>
            <P>
              The full guide, including DNS, R2 and KV setup and troubleshooting, is{' '}
              <a
                href="https://github.com/chiku524/bountyhub/blob/main/docs/DEPLOYMENT.md"
                className={linkClass}
                target="_blank"
                rel="noopener noreferrer"
              >
                docs/DEPLOYMENT.md
              </a>{' '}
              in the repository.
            </P>
          </Card>
        </Section>
      )

    case 'legal':
      return (
        <Section title="Legal">
          <Card>
            <P>The Terms of Service and Privacy Policy govern your use of BountyHub. By using the platform, you accept them.</P>
            <List
              items={[
                <In key="terms" to="/terms">Terms of Service</In>,
                <In key="privacy" to="/privacy">Privacy Policy</In>,
              ]}
            />
          </Card>
        </Section>
      )

    case 'need-help':
      return (
        <Section title="Need Help?">
          <div className={`${cardClass} flex flex-col @sm/main:flex-row gap-4 items-center justify-between`}>
            <p className={bodyClass}>
              Can't find what you need? Open <strong>Guide</strong> (the help button at the bottom-right) for answers or a tour, ask the
              community, or email support.
            </p>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/community"
                className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm"
              >
                <FiMessageSquare className="w-4 h-4 mr-2" />
                Ask the Community
              </Link>
              <a
                href="mailto:support@bountyhub.tech"
                className="inline-flex items-center px-4 py-2 bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-white rounded-lg hover:bg-neutral-300 dark:hover:bg-neutral-600 transition-colors text-sm"
              >
                <FiMail className="w-4 h-4 mr-2" />
                Contact Support
              </a>
            </div>
          </div>
        </Section>
      )
  }
}

export default function DocsSingle() {
  const { hash } = useLocation()
  const rawId = hash.slice(1)
  const sectionId = useMemo(() => resolveSection(rawId), [rawId])

  // Keep the address in step with the section shown: fill in the default on a bare /docs, and
  // rewrite old or unknown section ids to the one we landed on.
  useEffect(() => {
    if (rawId !== sectionId) {
      window.history.replaceState(null, '', `#${sectionId}`)
    }
  }, [rawId, sectionId])

  // Start each section at the top, and keep the current entry visible in the table of contents
  // (on narrow screens it is a sideways-scrolling row).
  useEffect(() => {
    document.getElementById('main-content')?.scrollTo({ top: 0 })
    const nav = document.getElementById('docs-toc')
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if (nav && active) {
      nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2
    }
  }, [sectionId])

  const groups = useMemo(() => {
    const out: Array<{ name: string; items: Array<(typeof SECTIONS)[number]> }> = []
    for (const s of SECTIONS) {
      const last = out[out.length - 1]
      if (last && last.name === s.group) last.items.push(s)
      else out.push({ name: s.group, items: [s] })
    }
    return out
  }, [])

  return (
    <div className="h-full min-h-0 flex flex-col w-full max-w-full">
      <PageMetadata
        title="Documentation - bountyhub"
        description="How BountyHub works: bounties, refunds, wallet and fees, governance, chat, notifications, bug bounties, the desktop app, and the API."
        keywords="bountyhub, documentation, user guide, bounty, refund, BBUX, fees, API, developer"
      />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-100 focus:px-4 focus:py-2 focus:bg-indigo-600 focus:text-white focus:rounded-lg"
      >
        Skip to main content
      </a>

      {/* Hairline inset from the layout glass so the doc shell reads as nested, not flush. */}
      <div className="flex min-h-0 w-full max-w-full flex-1 flex-col overflow-hidden p-0.5 @sm/main:p-1">
        {/* Full-height container: only content inside scrolls (TOC + section), not the page */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-sm @xl/main:flex-row dark:border-neutral-700 dark:bg-neutral-800/95">
          {/* Table of contents: a scrolling row on narrow screens, a grouped sidebar on wide ones */}
          <aside
            className="flex min-h-0 w-full shrink-0 flex-col overflow-y-auto overflow-x-hidden border-b border-neutral-200 scrollbar-hide @xl/main:w-56 @xl/main:border-b-0 @xl/main:border-r dark:border-neutral-700"
            aria-label="Table of contents"
          >
            <nav id="docs-toc" className="relative flex flex-row gap-0.5 overflow-x-auto overscroll-x-contain px-2 py-2 scrollbar-hide @xl/main:flex-col @xl/main:overflow-x-visible @xl/main:px-3 @xl/main:py-3">
              {groups.map((group) => (
                <div key={group.name} className="contents @xl/main:block @xl/main:mb-3">
                  <p className="hidden @xl/main:block px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    {group.name}
                  </p>
                  {group.items.map((s) => (
                    <a
                      key={s.id}
                      href={`#${s.id}`}
                      aria-current={sectionId === s.id ? 'page' : undefined}
                      className={`block shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-200 ${
                        sectionId === s.id
                          ? 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300'
                          : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-700/50 hover:text-neutral-900 dark:hover:text-white'
                      }`}
                    >
                      {s.label}
                    </a>
                  ))}
                </div>
              ))}
            </nav>
          </aside>

          {/* Section content - scrollable within container */}
          <main
            id="main-content"
            className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden scrollbar-hide focus:outline-none"
            tabIndex={-1}
          >
            <div className="mx-auto w-full max-w-4xl break-words px-3 py-4 pb-12 @sm/main:px-5 @sm/main:py-6 @5xl/main:px-8">
              <SectionContent id={sectionId} />
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
