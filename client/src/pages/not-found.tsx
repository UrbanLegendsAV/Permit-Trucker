import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { PublicShell } from "@/components/app/shell";

export default function NotFound() {
  return (
    <PublicShell showSignIn={false}>
      <h1 className="text-2xl font-bold" data-testid="text-not-found">We could not find that page</h1>
      <p className="mt-2 text-muted-foreground">The link may be old, or the page may have moved.</p>
      <Button asChild size="tap" className="mt-6 w-full" data-testid="button-go-home">
        <Link href="/">Go to the home page</Link>
      </Button>
    </PublicShell>
  );
}
