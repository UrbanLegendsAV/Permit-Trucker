import { lazy, Suspense, type ComponentType } from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { ErrorBoundary } from "@/components/error-boundary";
import { ErrorBlock, FullPageLoading } from "@/components/app/states";
import { useAuth } from "@/hooks/use-auth";
import { useConfig, type AppConfig } from "@/hooks/use-config";
import Landing from "@/pages/landing";
import AuthPage from "@/pages/auth";
import NotFound from "@/pages/not-found";

const HomePage = lazy(() => import("@/pages/home"));
const Onboarding = lazy(() => import("@/pages/onboarding"));
const NewPermit = lazy(() => import("@/pages/new-permit"));
const PermitsPage = lazy(() => import("@/pages/permits"));
const PermitDetailPage = lazy(() => import("@/pages/permit-detail"));
const AccountPage = lazy(() => import("@/pages/account"));
const ForgotPasswordPage = lazy(() => import("@/pages/forgot-password"));
const ResetPasswordPage = lazy(() => import("@/pages/reset-password"));
const PrivacyPage = lazy(() => import("@/pages/legal").then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import("@/pages/legal").then((m) => ({ default: m.TermsPage })));
const ToolsPage = lazy(() => import("@/pages/tools"));
const AdminSourcesPage = lazy(() => import("@/pages/admin-sources"));

// Staff tools and the parts of the product that are switched off for launch.
// They keep their earlier look and load only when opened.
const LegacyArea = lazy(() => import("@/legacy/legacy-area"));

type Feature = keyof AppConfig["features"];

/** Signed-in pages. Signed-out visitors are sent to sign in and brought back after. */
function Private({ component: Page }: { component: ComponentType }) {
  const { isAuthenticated } = useAuth();
  const [location] = useLocation();
  if (!isAuthenticated) return <Redirect to={`/auth?next=${encodeURIComponent(location)}`} />;
  return <Page />;
}

function StaffOnly({ component: Page }: { component: ComponentType }) {
  const { user, isAuthenticated } = useAuth();
  const [location] = useLocation();
  if (!isAuthenticated) return <Redirect to={`/auth?next=${encodeURIComponent(location)}`} />;
  if (user?.role !== "admin" && user?.role !== "owner") return <NotFound />;
  return <Page />;
}

function AppRouter() {
  const { isAuthenticated, isLoading, sessionError, retrySession } = useAuth();
  const { config, isLoading: configLoading } = useConfig();

  if (isLoading || configLoading) return <FullPageLoading />;
  // The server did not answer. Say so, rather than treating the person as signed out.
  if (sessionError) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center bg-background px-4">
        <h1 className="mb-4 text-2xl font-bold">PermitPilot</h1>
        <ErrorBlock error={sessionError} onRetry={() => retrySession()} />
      </main>
    );
  }

  const on = (feature: Feature) => config.features[feature];

  return (
    <Suspense fallback={<FullPageLoading />}>
      <Switch>
        <Route path="/">{isAuthenticated ? <HomePage /> : <Landing />}</Route>
        <Route path="/auth">{isAuthenticated ? <Redirect to="/" /> : <AuthPage />}</Route>
        <Route path="/forgot-password" component={ForgotPasswordPage} />
        <Route path="/reset-password" component={ResetPasswordPage} />
        <Route path="/privacy" component={PrivacyPage} />
        <Route path="/terms" component={TermsPage} />
        <Route path="/dashboard"><Redirect to="/" /></Route>
        <Route path="/onboarding"><Private component={Onboarding} /></Route>
        <Route path="/new-permit"><Private component={NewPermit} /></Route>
        <Route path="/permits"><Private component={PermitsPage} /></Route>
        <Route path="/permits/:id"><Private component={PermitDetailPage} /></Route>
        <Route path="/account"><Private component={AccountPage} /></Route>
        <Route path="/tools"><Private component={ToolsPage} /></Route>
        <Route path="/profile"><Redirect to="/account" /></Route>
        <Route path="/admin/sources"><StaffOnly component={AdminSourcesPage} /></Route>
        <Route path="/admin"><StaffOnly component={LegacyArea} /></Route>
        <Route path="/admin/test-parsing">{on("autofill") ? <StaffOnly component={LegacyArea} /> : <NotFound />}</Route>
        {on("badges") && <Route path="/badges"><Private component={LegacyArea} /></Route>}
        {on("directory") && <Route path="/directory" component={LegacyArea} />}
        {on("directory") && <Route path="/directory/:slug" component={LegacyArea} />}
        {on("directory") && <Route path="/directory/:slug/edit"><Private component={LegacyArea} /></Route>}
        {on("directory") && <Route path="/claim/:slug" component={LegacyArea} />}
        {on("directory") && <Route path="/discover" component={LegacyArea} />}
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AppRouter />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
