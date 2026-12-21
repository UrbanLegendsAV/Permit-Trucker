import type { ReactNode } from "react";
import { Link } from "wouter";
import { PublicShell } from "@/components/app/shell";
import { useConfig } from "@/hooks/use-config";

function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  const { config } = useConfig();
  return (
    <PublicShell>
      <h1 className="text-2xl font-bold">{title}</h1>
      {!config.legalReviewed && (
        <p className="mt-3 rounded-lg border border-warn-border bg-warn-soft p-3 font-medium text-warn-strong" data-testid="text-legal-draft">
          Draft. This page describes how the app works today. It has not been reviewed by a lawyer yet.
        </p>
      )}
      <div className="mt-4 space-y-4 [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc">{children}</div>
      <p className="mt-6">
        {config.supportEmail ? (
          <>
            Questions? Email <a className="font-bold text-primary underline" href={`mailto:${config.supportEmail}`}>{config.supportEmail}</a>.
          </>
        ) : null}
      </p>
      <Link href="/" className="mt-2 flex min-h-12 items-center font-bold text-primary underline">Back to the home page</Link>
    </PublicShell>
  );
}

export function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>PermitPilot is a tool for keeping track of food truck and trailer permits. This page says what we keep and why.</p>
      <h2>What we keep</h2>
      <ul>
        <li>Your email address and, if you give it, your first name.</li>
        <li>Your password, stored in a scrambled form that we cannot read.</li>
        <li>What you enter about your truck or trailer, your permits, your checklists, dates and notes.</li>
      </ul>
      <h2>What we use it for</h2>
      <ul>
        <li>To sign you in and show you your own permits.</li>
        <li>To send you a password reset email when you ask for one.</li>
      </ul>
      <h2>What we do not do</h2>
      <ul>
        <li>We do not sell your information.</li>
        <li>We do not send your information to your town or to any government office.</li>
        <li>We do not show ads or use advertising trackers.</li>
      </ul>
      <h2>Cookies</h2>
      <p>We use one cookie to keep you signed in. It is removed when you sign out.</p>
      <h2>Deleting your information</h2>
      <p>You can delete permits and vehicles yourself in the app. To delete your whole account, contact us and we will remove it.</p>
    </LegalPage>
  );
}

export function TermsPage() {
  return (
    <LegalPage title="Terms">
      <h2>What PermitPilot is</h2>
      <p>PermitPilot helps you organize the paperwork for food truck and trailer permits. It is a checklist and a tracker.</p>
      <h2>What it is not</h2>
      <ul>
        <li>It is not legal advice.</li>
        <li>It does not issue permits and it is not connected to any town, health department or government office.</li>
        <li>It does not send applications for you.</li>
      </ul>
      <h2>Check with your town</h2>
      <p>
        Permit rules, fees and deadlines are set by each town or health district and they change. Information marked “not yet
        verified” has not been checked against an official source. Even where a source is shown, always confirm with the town
        before you pay a fee, send an application or start selling. You are responsible for holding the right permits.
      </p>
      <h2>Your account</h2>
      <p>Keep your password private. You are responsible for what is entered under your account.</p>
      <h2>Changes</h2>
      <p>We may change or stop the service. If these terms change, the new version will be posted on this page.</p>
    </LegalPage>
  );
}
