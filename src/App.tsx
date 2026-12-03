import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, useLocation, Navigate, useParams } from 'react-router-dom'
import { isReservedProfilePath } from './utils/reservedProfilePaths'
import { HelmetProvider } from 'react-helmet-async'
import { AuthProvider, useAuth } from './contexts/AuthProvider'
import { SolanaWalletProvider } from './contexts/SolanaWalletProvider'
import { ToastProvider } from './contexts/ToastContext'
import { DesktopUpdateProvider, useDesktopUpdate } from './contexts/DesktopUpdateContext'
import { DesktopUpdateOverlay } from './components/DesktopUpdateOverlay'
import { DesktopAboutDialog } from './components/DesktopAboutDialog'
import Layout from './components/Layout'
import { ScrollToTop } from './components/ScrollToTop'
import { AnimatedBackground } from './components/AnimatedBackground'
import { TopNav } from './components/TopNav'
import { HomeNav } from './components/HomeNav'
import { Footer } from './components/Footer'
import { PageMetadata } from './components/PageMetadata'
import { useDesktopUpdater } from './hooks/useDesktopUpdater'
import { useDesktopWindowState } from './hooks/useDesktopWindowState'
import { useDesktopMenuEvents } from './hooks/useDesktopMenuEvents'
import { useDesktopShortcuts } from './hooks/useDesktopShortcuts'
import ChatSidebar from './components/ChatSidebar'
import { ErrorBoundary } from './components/ErrorBoundary'
import { PageRouteSkeleton } from './components/PageRouteSkeleton'
import { CommandPaletteProvider } from './components/CommandPalette'
import { SupportGuideProvider } from './contexts/SupportGuideContext'
import { SupportGuide } from './components/support/SupportGuide'
import { ProtectedRoute } from './components/ProtectedRoute'
import '@solana/wallet-adapter-react-ui/styles.css'

// Eager-load critical above-the-fold route
import Home from './pages/Home'
import { DesktopShell } from './components/DesktopShell'
import { DesktopHomeGate } from './components/DesktopHomeGate'
import { DesktopLaunch } from './components/DesktopLaunch'
import { isDesktopApp } from './utils/desktop'
import { OfflineBanner } from './components/OfflineBanner'
import { useDesktopIntegration } from './hooks/useDesktopIntegration'
import { useNotificationAlerts } from './hooks/useNotificationAlerts'
import { isAuthPath } from './utils/authPaths'
import { installGravityPixel } from './installGravityPixel'

// Lazy-load all other routes for smaller initial bundle
const Login = lazy(() => import('./pages/Login'))
const Signup = lazy(() => import('./pages/Signup'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const EmailUnsubscribe = lazy(() => import('./pages/EmailUnsubscribe'))
const Profile = lazy(() => import('./pages/Profile'))
const ProfileActivity = lazy(() => import('./pages/ProfileActivity'))
const ProfilePosts = lazy(() => import('./pages/ProfilePosts'))
const ProfileBookmarks = lazy(() => import('./pages/ProfileBookmarks'))
const Community = lazy(() => import('./pages/Community'))
const Chat = lazy(() => import('./pages/Chat'))
const Governance = lazy(() => import('./pages/Governance'))
const Admin = lazy(() => import('./pages/Admin'))
const Analytics = lazy(() => import('./pages/Analytics'))
const Wallet = lazy(() => import('./pages/Wallet'))
const Settings = lazy(() => import('./pages/Settings'))
const CreatePost = lazy(() => import('./pages/CreatePost'))
const PostDetail = lazy(() => import('./pages/PostDetail'))
const UserProfile = lazy(() => import('./pages/UserProfile'))
const UserPosts = lazy(() => import('./pages/UserPosts'))
const Transactions = lazy(() => import('./pages/Transactions'))
const RefundRequests = lazy(() => import('./pages/RefundRequests'))
const DocsSingle = lazy(() => import('./pages/DocsSingle'))
const Privacy = lazy(() => import('./pages/Privacy'))
const Terms = lazy(() => import('./pages/Terms'))
const BugBountyCampaigns = lazy(() => import('./pages/BugBountyCampaigns'))
const BugBountyCampaignCreate = lazy(() => import('./pages/BugBountyCampaignCreate'))
const BugBountyCampaignDetail = lazy(() => import('./pages/BugBountyCampaignDetail'))
const BugBountySubmit = lazy(() => import('./pages/BugBountySubmit'))
const BugBountySubmissionDetail = lazy(() => import('./pages/BugBountySubmissionDetail'))
const Repositories = lazy(() => import('./pages/Repositories'))
const RepositoryDetail = lazy(() => import('./pages/RepositoryDetail'))
const Contributions = lazy(() => import('./pages/Contributions'))
const Download = lazy(() => import('./pages/Download'))
const Pitch = lazy(() => import('./pages/Pitch'))
const NotFound = lazy(() => import('./pages/NotFound'))

function RouteFallback() {
  return <PageRouteSkeleton />
}

function UserProfileRoute() {
  const { username } = useParams<{ username: string }>()
  const { user } = useAuth()
  if (username && isReservedProfilePath(username)) {
    return <NotFound />
  }
  // Your own public URL shows the owner view (editable picture, bookmarks, GitHub sync) instead of a second, different layout.
  if (user && username && user.username?.toLowerCase() === username.toLowerCase()) {
    return <Profile />
  }
  return <UserProfile />
}

function RepositoryDetailRoute() {
  const { id } = useParams<{ id: string }>()
  return <RepositoryDetail key={id ?? ''} />
}

function DocsAwareRoutes() {
  const location = useLocation()
  const routes = (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<RootHomeElement />} />
        <Route path="/launch" element={<DesktopLaunch />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/email/unsubscribe" element={<EmailUnsubscribe />} />
        <Route path="/profile" element={<ProtectedRoute title="Sign in to view your profile"><Profile /></ProtectedRoute>} />
        <Route path="/profile/activity" element={<ProtectedRoute><ProfileActivity /></ProtectedRoute>} />
        <Route path="/profile/posts" element={<ProtectedRoute><ProfilePosts /></ProtectedRoute>} />
        <Route path="/profile/bookmarks" element={<ProtectedRoute><ProfileBookmarks /></ProtectedRoute>} />
        <Route path="/community" element={<Community />} />
        <Route path="/chat" element={<ProtectedRoute title="Sign in to use chat"><Chat /></ProtectedRoute>} />
        <Route path="/governance" element={<ProtectedRoute title="Sign in for governance"><Governance /></ProtectedRoute>} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/wallet" element={<ProtectedRoute title="Wallet access required" description="Please log in to access your wallet."><Wallet /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute title="Sign in to open settings"><Settings /></ProtectedRoute>} />
        <Route path="/posts/create" element={<ProtectedRoute title="Sign in to create a post"><CreatePost /></ProtectedRoute>} />
        <Route path="/posts/:postId" element={<PostDetail />} />
        <Route path="/users/:username" element={<UserProfileRoute />} />
        <Route path="/users/:username/posts" element={<UserPosts />} />
        <Route path="/download" element={<Download />} />
        <Route path="/downloads" element={<Navigate to="/download" replace />} />
        <Route path="/pitch" element={<Pitch />} />
        <Route path="/executive-summary" element={<Navigate to="/pitch" replace />} />
        <Route path="/transactions" element={<ProtectedRoute><Transactions /></ProtectedRoute>} />
        <Route path="/refund-requests" element={<ProtectedRoute><RefundRequests /></ProtectedRoute>} />
        <Route path="/docs" element={<DocsSingle />} />
        <Route path="/docs/platform" element={<Navigate to="/docs#platform-features" replace />} />
        <Route path="/docs/user-guide" element={<Navigate to="/docs#user-guide" replace />} />
        <Route path="/docs/developer-guide" element={<Navigate to="/docs#developer-guide" replace />} />
        <Route path="/docs/api-reference" element={<Navigate to="/docs#api-reference" replace />} />
        <Route path="/docs/deployment-guide" element={<Navigate to="/docs#deployment" replace />} />
        <Route path="/docs/legal" element={<Navigate to="/docs#legal" replace />} />
        <Route path="/docs/refund-system" element={<Navigate to="/docs#refund-system" replace />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/admin" element={<ProtectedRoute role="admin" title="Admin access required"><Admin /></ProtectedRoute>} />
        <Route path="/bug-bounty/campaigns" element={<BugBountyCampaigns />} />
        <Route path="/bug-bounty/campaigns/create" element={<ProtectedRoute><BugBountyCampaignCreate /></ProtectedRoute>} />
        <Route path="/bug-bounty/campaigns/:id" element={<BugBountyCampaignDetail />} />
        <Route path="/bug-bounty/campaigns/:id/submit" element={<ProtectedRoute><BugBountySubmit /></ProtectedRoute>} />
        <Route path="/bug-bounty/campaigns/:id/edit" element={<ProtectedRoute><BugBountyCampaignCreate /></ProtectedRoute>} />
        <Route path="/bug-bounty/submissions/:id" element={<ProtectedRoute title="Sign in to view this report"><BugBountySubmissionDetail /></ProtectedRoute>} />
        <Route path="/repositories" element={<ProtectedRoute title="Sign in to view repositories"><Repositories /></ProtectedRoute>} />
        <Route path="/repositories/:id" element={<ProtectedRoute><RepositoryDetailRoute /></ProtectedRoute>} />
        <Route path="/contributions" element={<ProtectedRoute title="Sign in to view contributions"><Contributions /></ProtectedRoute>} />
        {/* Short @username links — must stay after all fixed app paths */}
        <Route path="/:username" element={<UserProfileRoute />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
  return location.pathname === '/docs' ? (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{routes}</div>
  ) : (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">{routes}</div>
  )
}

/** Root "/" route: desktop uses splash gate (dice.express / VibeMiner-style), web uses marketing landing. */
function RootHomeElement() {
  return isDesktopApp() ? <DesktopHomeGate /> : <Home />
}

function AppContent() {
  const location = useLocation()
  const { user, loading } = useAuth()
  const isHomePage = location.pathname === '/'
  const isAuthPage = isAuthPath(location.pathname)
  const isLegalPage = location.pathname === '/privacy' || location.pathname === '/terms'
  const isDownloadPage = location.pathname === '/download'
  const isPitchPage = location.pathname === '/pitch'
  const isDesktop = isDesktopApp()
  const isLoginOrSignupOrRoot =
    location.pathname === '/' ||
    isAuthPage ||
    location.pathname === '/launch'
  const showDesktopShell = isDesktop && !isLoginOrSignupOrRoot

  // Determine which navbar to show: HomeNav on home and download (web only; desktop has its own portal)
  // Pitch ships its own slim nav — treat as public so TopNav/ChatSidebar stay out of the way.
  const isPublicPage = isHomePage || isAuthPage || isLegalPage || isDownloadPage || isPitchPage
  // App pages always get TopNav (logged-out visitors see Log in / Sign up there), so shared post links have navigation.
  const showAuthenticatedNav = !isPublicPage && !loading
  const showHomeNav = (isHomePage || isDownloadPage) && !isDesktop
  
  // Handle OAuth redirect - wait for auth to load before showing authenticated layout
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search)
    if (urlParams.get('oauth_success') === 'true' && !loading) {
      // If auth is loaded but user is null, wait a bit more for cookie to be available
      if (!user) {
        setTimeout(() => {
          window.location.reload()
        }, 500)
      }
    }
  }, [loading, user])
  
  const desktopUpdate = useDesktopUpdate()
  // Desktop: check for updates on a schedule (skip on splash "/" — splash handles its own check)
  const skipUpdaterOnSplash = isDesktop && location.pathname === '/'
  useDesktopUpdater(
    desktopUpdate && !skipUpdaterOnSplash
      ? {
          setPhase: desktopUpdate.setPhase,
          setPendingUpdateVersion: desktopUpdate.setPendingUpdateVersion,
          registerRetry: desktopUpdate.registerRetry,
          registerConfirm: desktopUpdate.registerConfirm,
        }
      : null,
  )

  // Desktop: when in main app, restore/save window state and set min size
  const isMainApp = isDesktop && (location.pathname !== '/' || Boolean(user)) && (desktopUpdate?.phase === 'idle' || !desktopUpdate?.phase)
  useDesktopWindowState(isMainApp)

  // Desktop: native menu events (About, Preferences, Check for Updates), in-window shortcuts (Cmd+Q, Cmd+,),
  // external links in the default browser and close-to-tray behaviour
  const { aboutOpen, setAboutOpen } = useDesktopMenuEvents()
  useDesktopShortcuts()
  useDesktopIntegration()
  // OS alerts for new answers/bounties and the tray unread badge, on every route
  useNotificationAlerts()
  
  // Scroll to section handler for HomeNav
  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
  
  const hideCanvasOnDesktopSplash =
    isDesktop &&
    (location.pathname === '/' ||
      isAuthPage ||
      location.pathname === '/launch')

  return (
    <ErrorBoundary>
      <OfflineBanner />
      {/* Desktop: update status mini-app when installing */}
      {isDesktop && desktopUpdate?.phase !== 'idle' && <DesktopUpdateOverlay />}
      {/* Web + desktop main app: canvas. Hidden on splash/auth/launch (dice.express–style flat intro). */}
      {!hideCanvasOnDesktopSplash && <AnimatedBackground />}
      
      {/* Light/Dark mode container - Always flex-col; data-desktop for app-like styling */}
      <div className="relative z-10 flex min-h-screen min-w-0 w-full flex-col bg-white/5 dark:bg-neutral-900/5 transition-colors duration-200" data-desktop={isDesktop ? 'true' : undefined}>
        {/* Skip to main content - visible on focus for keyboard/screen reader users */}
        {(showAuthenticatedNav || showHomeNav || (isDesktop && showDesktopShell)) && (
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-indigo-600 focus:text-white focus:rounded-lg focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-neutral-900"
          >
            Skip to main content
          </a>
        )}
        {/* Navbar: web only; desktop uses DesktopShell sidebar */}
        {!isDesktop && (showHomeNav ? (
          <HomeNav onScrollTo={scrollToSection} />
        ) : showAuthenticatedNav ? (
          <TopNav />
        ) : null)}
        
        {/* Layout - desktop: shell (sidebar) on app pages; no sidebar on /, /login, /signup */}
        {isDesktop ? (
          showDesktopShell ? (
          <DesktopShell>
            <Layout showNav={false}>
              <ScrollToTop />
              <PageMetadata />
              <DocsAwareRoutes />
            </Layout>
          </DesktopShell>
          ) : (
            <Layout showNav={false}>
              <ScrollToTop />
              <PageMetadata />
              <DocsAwareRoutes />
            </Layout>
          )
        ) : (
          <Layout showNav={showAuthenticatedNav}>
            <ScrollToTop />
            <PageMetadata />
            <DocsAwareRoutes />
          </Layout>
        )}
        
        {/* Footer - web only (VibeMiner-style desktop has no footer) */}
        {!isDesktop && <Footer />}
        
        {/* Chat Sidebar - Only for authenticated pages */}
        {!isPublicPage && <ChatSidebar />}

        {/* Guide: product tour + support Q&A, always present (except /launch) */}
        <SupportGuide />

        {/* Desktop: About dialog (from tray → About BountyHub) */}
        {isDesktop && (
          <DesktopAboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
        )}
        
      </div>
    </ErrorBoundary>
  )
}

function App() {
  // Gravity Pixel — once at root; do not re-init on route changes.
  useEffect(() => {
    installGravityPixel()
  }, [])

  return (
    <HelmetProvider>
      <AuthProvider>
        <SolanaWalletProvider>
          <ToastProvider>
            <DesktopUpdateProvider>
              <SupportGuideProvider>
                <CommandPaletteProvider>
                  <AppContent />
                </CommandPaletteProvider>
              </SupportGuideProvider>
            </DesktopUpdateProvider>
          </ToastProvider>
        </SolanaWalletProvider>
      </AuthProvider>
    </HelmetProvider>
  )
}

export default App 