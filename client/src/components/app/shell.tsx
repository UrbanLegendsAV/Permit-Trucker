import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Home, ClipboardList, PlusCircle, UserRound, ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return <img src="/logo-light.svg" alt="PermitPilot" width={144} height={32} className={cn("h-8 w-auto", className)} />;
}

export const DISCLAIMER = "This is guidance, not legal advice. Always confirm with your town.";

export function Disclaimer({ className }: { className?: string }) {
  return (
    <p className={cn("text-sm text-muted-foreground", className)} data-testid="text-disclaimer">
      {DISCLAIMER}
    </p>
  );
}

const NAV = [
  { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" || p === "/dashboard" },
  { href: "/permits", label: "Permits", icon: ClipboardList, match: (p: string) => p.startsWith("/permits") },
  { href: "/new-permit", label: "Add", icon: PlusCircle, match: (p: string) => p === "/new-permit" },
  { href: "/account", label: "Account", icon: UserRound, match: (p: string) => p.startsWith("/account") },
];

interface ShellProps {
  children: ReactNode;
  /** Page heading shown under the top bar. */
  title?: string;
  /** Where the back arrow goes. Leave out on top-level pages. */
  back?: string;
  /** Hide the bottom tabs (used by step-by-step screens). */
  hideNav?: boolean;
}

/** Layout for signed-in screens: top bar, content, bottom tabs. */
export function AppShell({ children, title, back, hideNav }: ShellProps) {
  const [location] = useLocation();
  return (
    <div className="min-h-screen bg-background">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-3 focus:font-bold">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b bg-card">
        <div className="mx-auto flex h-14 max-w-xl items-center gap-2 px-4">
          {back ? (
            <Link href={back} className="-ml-2 flex h-12 min-w-12 items-center gap-1 rounded-lg px-2 font-medium text-primary" data-testid="link-back">
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              Back
            </Link>
          ) : (
            <Link href="/" className="flex h-12 items-center" aria-label="PermitPilot home">
              <Logo />
            </Link>
          )}
        </div>
      </header>
      <main id="main" className={cn("mx-auto max-w-xl px-4 pt-5 [overflow-wrap:anywhere]", hideNav ? "pb-10" : "pb-28")}>
        {title && <h1 className="mb-4 text-2xl font-bold leading-tight" data-testid="text-page-title">{title}</h1>}
        {children}
        <Disclaimer className="mt-8 border-t pt-4" />
      </main>
      {!hideNav && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t bg-card pb-[env(safe-area-inset-bottom)]">
          <ul className="mx-auto flex max-w-xl">
            {NAV.map((item) => {
              const active = item.match(location);
              return (
                <li key={item.href} className="flex-1">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-16 flex-col items-center justify-center gap-1 text-sm font-medium",
                      active ? "text-primary" : "text-muted-foreground",
                    )}
                    data-testid={`nav-${item.label.toLowerCase()}`}
                  >
                    <item.icon className="h-6 w-6" aria-hidden="true" strokeWidth={active ? 2.5 : 2} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}

/** Layout for signed-out screens. */
export function PublicShell({ children, showSignIn = true }: { children: ReactNode; showSignIn?: boolean }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <Link href="/" className="flex h-12 items-center" aria-label="PermitPilot home">
            <Logo />
          </Link>
          {showSignIn && (
            <Link href="/auth" className="flex h-12 items-center rounded-lg px-3 font-bold text-primary" data-testid="link-sign-in">
              Sign in
            </Link>
          )}
        </div>
      </header>
      <main id="main" className="mx-auto max-w-xl px-4 pb-10 pt-6 [overflow-wrap:anywhere]">{children}</main>
      <footer className="mx-auto max-w-xl border-t px-4 py-6 text-sm text-muted-foreground">
        <Disclaimer />
        <p className="mt-3 flex gap-4">
          <Link href="/privacy" className="inline-flex min-h-12 min-w-12 items-center underline">Privacy</Link>
          <Link href="/terms" className="inline-flex min-h-12 min-w-12 items-center underline">Terms</Link>
        </p>
      </footer>
    </div>
  );
}
