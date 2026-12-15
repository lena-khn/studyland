import { Component, lazy, Suspense, useCallback, useState, type ReactNode } from 'react';
import { featureOn } from '@/game/features';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useGame } from '@/stores/game';
import { useTimer } from '@/stores/timer';
import { usePlan } from '@/stores/plan';
import { useSettings } from '@/stores/settings';
import { useSound } from '@/stores/sound';
import { useHydrated } from '@/lib/hooks';
import { useAppEngines } from '@/features/engine';
import { Button } from '@/components/ui';
import { BootLoader, BootSettled, bootFail, SceneLoader, startBoot } from '@/features/loading';
import { AppLayout } from '@/components/layout/AppLayout';
import { RewardToast } from '@/components/Toast';
import { CompletionDialog } from '@/features/focus/CompletionDialog';
import { CloudSync } from '@/features/social/CloudSync';
import { AgeGate } from '@/features/social/AgeGate';
import { CommunityLive } from '@/features/community/CommunityLive';
import { Wayfinding } from '@/app/Wayfinding';
import { PlusSync } from '@/features/plus/PlusSync';

const loadLanding = () => import('@/pages/public/LandingPage');
const Landing = lazy(loadLanding);
const Legal = lazy(() => import('@/pages/public/LegalPage'));
const NotFound = lazy(() => import('@/pages/public/SystemPages').then((m) => ({ default: m.NotFound })));
const Maintenance = lazy(() => import('@/pages/public/SystemPages').then((m) => ({ default: m.Maintenance })));
const Visit = lazy(() => import('@/pages/public/VisitPage'));
const Auth = lazy(() => import('@/pages/auth/AuthPages'));
const Onboarding = lazy(() => import('@/pages/app/OnboardingPage'));
const Home = lazy(() => import('@/pages/app/HomePage'));
const Build = lazy(() => import('@/pages/app/BuildPage'));
const Upgrades = lazy(() => import('@/pages/app/UpgradesPage'));
const Exterior = lazy(() => import('@/pages/app/ExteriorPage'));
const Town = lazy(() => import('@/pages/app/TownPage'));
const Focus = lazy(() => import('@/pages/app/FocusPage'));
const StudyRoom = lazy(() => import('@/pages/app/StudyRoomPage'));
const JoinInvite = lazy(() => import('@/pages/app/StudyRoomPage').then((m) => ({ default: m.JoinInvite })));
const Friends = lazy(() => import('@/pages/app/FriendsPage'));
const Community = lazy(() => import('@/pages/app/CommunityPage'));
const CommunityHub = lazy(() => import('@/pages/app/community/CommunityHub'));
const RoomsTab = lazy(() => import('@/pages/app/community/RoomsTab'));
const MessagesTab = lazy(() => import('@/pages/app/community/MessagesTab'));
const ProfileTab = lazy(() => import('@/pages/app/community/ProfileTab'));
const ShowcasesTab = lazy(() => import('@/pages/app/ShowcasePage').then((m) => ({ default: m.ShowcasesTab })));
const SharedHomeTab = lazy(() => import('@/pages/app/community/SharedHomeTab'));
const Insights = lazy(() => import('@/pages/app/InsightsPage'));
const ClubsTab = lazy(() => import('@/pages/app/community/ClubsTab'));
const ClubPage = lazy(() => import('@/pages/app/community/ClubsTab').then((m) => ({ default: m.ClubPage })));
const Shop = lazy(() => import('@/pages/app/ShopPage'));
const Inventory = lazy(() => import('@/pages/app/InventoryPage'));
const Companions = lazy(() => import('@/pages/app/CompanionsPage'));
const AvatarPage = lazy(() => import('@/pages/app/AvatarPage'));
const Planner = lazy(() => import('@/pages/app/PlannerPage'));
const Achievements = lazy(() => import('@/pages/app/AchievementsPage'));
const Stats = lazy(() => import('@/pages/app/StatsPage'));
const Notifications = lazy(() => import('@/pages/app/NotificationsPage'));
const Profile = lazy(() => import('@/pages/app/ProfilePage'));
const SettingsPage = lazy(() => import('@/pages/app/SettingsPage'));
const Moderation = lazy(() => import('@/pages/app/ModerationPage'));
const PlusPage = lazy(() => import('@/pages/app/PlusPages').then((m) => ({ default: m.PlusPage })));
const PlusCheckout = lazy(() => import('@/pages/app/PlusPages').then((m) => ({ default: m.CheckoutPage })));
const PlusSuccess = lazy(() => import('@/pages/app/PlusPages').then((m) => ({ default: m.PaymentSuccessPage })));
const PlusNotCompleted = lazy(() => import('@/pages/app/PlusPages').then((m) => ({ default: m.PaymentNotCompletedPage })));
const PublicPricing = lazy(() => import('@/pages/public/PricingPage'));
const Subscription = lazy(() => import('@/pages/app/PlusPages').then((m) => ({ default: m.SubscriptionPage })));
// development-only art check for the study café; tree-shaken from production builds
const SceneGallery = import.meta.env.DEV ? lazy(() => import('@/pages/dev/SceneGallery')) : null;
const PlushLab = import.meta.env.DEV ? lazy(() => import('@/pages/dev/PlushLab')) : null;
const AvatarLab = import.meta.env.DEV ? lazy(() => import('@/pages/dev/characters/AvatarLab')) : null;
const CharacterConcepts = import.meta.env.DEV ? lazy(() => import('@/pages/dev/characters/CharacterConcepts')) : null;
const UiGallery = import.meta.env.DEV ? lazy(() => import('@/pages/dev/UiGallery')) : null;
const RoofLab = import.meta.env.DEV ? lazy(() => import('@/pages/dev/RoofLab')) : null;
const ArtDirections = import.meta.env.DEV ? lazy(() => import('@/pages/dev/art/ArtDirections')) : null;

const STORES = [useGame, useTimer, usePlan, useSettings, useSound];

/** Public pages that are still downloading (the app's own pages load inside AppLayout). */
function Loading() {
  return <SceneLoader overlay />;
}

/** Tells the boot the first public page has painted (app pages report from inside AppLayout). */
function TopSettled() {
  const { pathname } = useLocation();
  return <BootSettled when={!pathname.startsWith('/app')} />;
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    // during the first load, the loader shows its own retry state on top
    bootFail(error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    const chunk = /Loading chunk|dynamically imported module/i.test(this.state.error.message);
    return (
      <div className="sl-paper grid min-h-dvh place-items-center p-6 text-center">
        <div className="max-w-md">
          <h1 className="mb-2 text-2xl">{chunk ? 'Connection hiccup' : 'Oops — something tipped over'}</h1>
          <p className="mb-4 text-muted">{chunk ? 'Part of the app couldn’t load. Check your connection and try again.' : 'An unexpected error happened. Your progress is saved on this device.'}</p>
          <Button onClick={() => location.reload()}>Reload StudyLand</Button>
        </div>
      </div>
    );
  }
}

function RequireOnboarded({ children }: { children: ReactNode }) {
  const onboarded = useGame((s) => s.profile.onboarded);
  const loc = useLocation();
  if (!onboarded) return <Navigate to="/onboarding" replace state={{ from: loc.pathname }} />;
  return <>{children}</>;
}

function Engines() {
  useAppEngines();
  return null;
}

export function App() {
  const hydrated = useHydrated(STORES);
  // the first screen: real progress from the stores, fonts, the first page (and its own assets)
  useState(() => startBoot({ stores: STORES, prepare: window.location.pathname === '/' ? loadLanding : undefined }));
  const [booting, setBooting] = useState(true);
  const booted = useCallback(() => setBooting(false), []);
  return (
    <>
      {hydrated && <Routed />}
      {booting && <BootLoader onDone={booted} />}
    </>
  );
}

function Routed() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Engines />
        <CloudSync />
        <AgeGate />
        <CommunityLive />
        <PlusSync />
        <Wayfinding />
        <Suspense fallback={<Loading />}>
          <TopSettled />
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/privacy" element={<Legal doc="privacy" />} />
            <Route path="/terms" element={<Legal doc="terms" />} />
            <Route path="/guidelines" element={<Legal doc="guidelines" />} />
            <Route path="/about" element={<Legal doc="about" />} />
            <Route path="/pricing" element={<PublicPricing />} />
            <Route path="/refunds" element={<Legal doc="refunds" />} />
            <Route path="/subscription" element={<Legal doc="subscription" />} />
            <Route path="/contact" element={<Navigate to="/about#contact" replace />} />
            <Route path="/visit" element={<Visit />} />
            <Route path="/maintenance" element={<Maintenance />} />
            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/signup" element={<Auth mode="signup" />} />
            <Route path="/forgot" element={<Auth mode="forgot" />} />
            <Route path="/reset" element={<Auth mode="reset" />} />
            <Route path="/auth/callback" element={<Auth mode="callback" />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/join/:token" element={<JoinInvite />} />
            {SceneGallery && <Route path="/dev/study-scene" element={<SceneGallery />} />}
            {PlushLab && <Route path="/dev/plush" element={<PlushLab />} />}
            {CharacterConcepts && <Route path="/dev/characters" element={<CharacterConcepts />} />}
            {AvatarLab && <Route path="/dev/avatars" element={<AvatarLab />} />}
            {UiGallery && <Route path="/dev/ui" element={<UiGallery />} />}
            {RoofLab && <Route path="/dev/roofs" element={<RoofLab />} />}
            {ArtDirections && <Route path="/dev/art" element={<ArtDirections />} />}
            <Route
              path="/app"
              element={
                <RequireOnboarded>
                  <AppLayout />
                </RequireOnboarded>
              }
            >
              <Route index element={<Home />} />
              <Route path="build" element={<Build />} />
              <Route path="upgrades" element={<Upgrades />} />
              <Route path="exterior" element={<Exterior />} />
              <Route path="town" element={featureOn('town') ? <Town /> : <Navigate to="/app" replace />} />
              <Route path="focus" element={<Focus />} />
              <Route path="study/:id" element={<StudyRoom />} />
              <Route path="friends" element={<Navigate to="/app/community/friends" replace />} />
              <Route path="community" element={<CommunityHub />}>
                <Route index element={<RoomsTab />} />
                <Route path="posts" element={featureOn('discussions') ? <Community /> : <Navigate to="/app/community" replace />} />
                <Route path="c/:slug" element={featureOn('discussions') ? <Community /> : <Navigate to="/app/community" replace />} />
                <Route path="rooms" element={<Navigate to="/app/community" replace />} />
                <Route path="friends" element={<Friends />} />
                <Route path="clubs" element={featureOn('clubs') ? <ClubsTab /> : <Navigate to="/app/community" replace />} />
                <Route path="clubs/:id" element={featureOn('clubs') ? <ClubPage /> : <Navigate to="/app/community" replace />} />
                <Route path="messages" element={featureOn('messages') ? <MessagesTab /> : <Navigate to="/app/community/friends" replace />} />
                <Route path="messages/:id" element={featureOn('messages') ? <MessagesTab /> : <Navigate to="/app/community/friends" replace />} />
                <Route path="showcases" element={featureOn('showcases') ? <ShowcasesTab /> : <Navigate to="/app/community" replace />} />
                <Route path="home" element={featureOn('sharedHomes') ? <SharedHomeTab /> : <Navigate to="/app/community" replace />} />
                <Route path="u/:id" element={<ProfileTab />} />
                <Route path=":slug" element={featureOn('discussions') ? <Community /> : <Navigate to="/app/community" replace />} />
              </Route>
              <Route path="showcase" element={<Navigate to="/app/community/showcases" replace />} />
              <Route path="shop" element={<Shop />} />
              <Route path="inventory" element={<Inventory />} />
              <Route path="companions" element={<Companions />} />
              <Route path="avatar" element={<AvatarPage />} />
              <Route path="planner" element={<Planner />} />
              <Route path="achievements" element={<Achievements />} />
              <Route path="stats" element={<Stats />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="profile" element={<Profile />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="moderation" element={<Moderation />} />
              <Route path="insights" element={<Insights />} />
              <Route path="plus" element={<PlusPage />} />
              <Route path="plus/checkout" element={<PlusCheckout />} />
              <Route path="plus/success" element={<PlusSuccess />} />
              <Route path="plus/canceled" element={<PlusNotCompleted />} />
              <Route path="plus/failed" element={<PlusNotCompleted failed />} />
              <Route path="settings/subscription" element={<Subscription />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        <RewardToast />
        <CompletionDialog />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
