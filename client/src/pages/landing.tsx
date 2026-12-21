import { Link } from "wouter";
import { ClipboardCheck, CalendarClock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicShell } from "@/components/app/shell";

const POINTS = [
  { icon: MapPin, title: "Pick your towns", text: "Choose each Connecticut town where you sell." },
  { icon: ClipboardCheck, title: "Follow the checklist", text: "Tick off the paperwork as you get it ready." },
  { icon: CalendarClock, title: "See what is due", text: "Save each permit's end date and see what needs renewing." },
];

export default function Landing() {
  return (
    <PublicShell>
      <h1 className="text-3xl font-bold leading-tight">Keep track of your food truck permits</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        One simple checklist for each town you sell in. Made for food truck and trailer owners in Connecticut.
      </p>
      <div className="mt-6 space-y-3">
        <Button asChild size="tap" className="w-full" data-testid="button-get-started">
          <Link href="/auth?mode=register">Create a free account</Link>
        </Button>
        <Button asChild size="tap" variant="outline" className="w-full bg-card" data-testid="button-landing-sign-in">
          <Link href="/auth">I already have an account</Link>
        </Button>
      </div>

      <h2 className="mt-10 text-xl font-bold">How it works</h2>
      <ol className="mt-4 space-y-3">
        {POINTS.map((point, index) => (
          <li key={point.title} className="flex gap-4 rounded-xl border bg-card p-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <point.icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <p className="font-bold">
                {index + 1}. {point.title}
              </p>
              <p className="text-muted-foreground">{point.text}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-8 rounded-xl border border-warn-border bg-warn-soft p-4 text-warn-strong">
        <h2 className="font-bold">Good to know</h2>
        <p className="mt-1">
          PermitPilot helps you stay organized. It does not issue permits, and it does not replace your town or health
          department. Rules, fees and deadlines change, so always confirm them with the town.
        </p>
      </div>
    </PublicShell>
  );
}
