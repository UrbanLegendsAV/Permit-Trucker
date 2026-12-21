import { Switch, Route } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import Admin from "@/pages/admin";
import AdminTestParsing from "@/pages/admin-test-parsing";
import BadgesPage from "@/pages/badges";
import Discover from "@/pages/discover";
import DirectoryPage from "@/pages/directory";
import TruckProfilePage from "@/pages/truck-profile";
import ClaimFlow from "@/pages/claim-flow";
import EditListingPage from "@/pages/edit-listing";
import NotFound from "@/pages/not-found";
import "leaflet/dist/leaflet.css";

/**
 * Staff tools, plus features that are switched off for launch (directory, badges,
 * document reading). App.tsx decides whether a route may reach this file at all.
 */
export default function LegacyArea() {
  return (
    <ThemeProvider defaultTheme="light" storageKey="permitpilot-theme">
      <TooltipProvider>
        <Toaster />
        <Switch>
          <Route path="/admin" component={Admin} />
          <Route path="/admin/test-parsing" component={AdminTestParsing} />
          <Route path="/badges" component={BadgesPage} />
          <Route path="/directory" component={DirectoryPage} />
          <Route path="/directory/:slug" component={TruckProfilePage} />
          <Route path="/directory/:slug/edit" component={EditListingPage} />
          <Route path="/claim/:slug" component={ClaimFlow} />
          <Route path="/discover" component={Discover} />
          <Route component={NotFound} />
        </Switch>
      </TooltipProvider>
    </ThemeProvider>
  );
}
