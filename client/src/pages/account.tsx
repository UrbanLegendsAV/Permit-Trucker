import { useState } from "react";
import { Link } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { ChevronRight, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/app/shell";
import { Card, ErrorBlock, Field, InlineError, LoadingBlock, inputClass } from "@/components/app/states";
import { useAuth } from "@/hooks/use-auth";
import { useConfig } from "@/hooks/use-config";
import { usePermitData } from "@/hooks/use-permit-data";
import { apiRequest, errorMessage, queryClient } from "@/lib/queryClient";
import { RECOMMENDED_TOOLS } from "@/lib/recommended-tools";

const rowClass = "flex min-h-14 items-center justify-between gap-3 px-4 py-3 font-bold";

export default function AccountPage() {
  const { user, logout, isLoggingOut } = useAuth();
  const { config } = useConfig();
  const { profiles, permits, isLoading, error, refetch } = usePermitData();
  const isAdmin = user?.role === "admin" || user?.role === "owner";
  const usesPassword = user?.authProvider === "email";

  const removeVehicle = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/profiles/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/profiles"] }),
  });

  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const renameVehicle = useMutation({
    mutationFn: async (v: { id: string; name: string }) => {
      await apiRequest("PATCH", `/api/profiles/${v.id}`, { vehicleName: v.name });
    },
    onSuccess: () => {
      setRenaming(null);
      queryClient.invalidateQueries({ queryKey: ["/api/profiles"] });
    },
  });

  return (
    <AppShell title="Account">
      <Card>
        <p className="text-sm text-muted-foreground">Signed in as</p>
        <p className="break-all font-bold" data-testid="text-account-email">{user?.email}</p>
      </Card>

      <section aria-labelledby="vehicles-title" className="mt-6">
        <h2 id="vehicles-title" className="text-lg font-bold">My trucks and trailers</h2>
        {isLoading ? (
          <LoadingBlock />
        ) : error ? (
          <div className="mt-3"><ErrorBlock error={error} onRetry={refetch} /></div>
        ) : (
          <>
            {profiles.length === 0 ? (
              <p className="mt-2 text-muted-foreground" data-testid="vehicles-empty">You have not added one yet.</p>
            ) : (
              <ul className="mt-3 divide-y overflow-hidden rounded-xl border bg-card">
                {profiles.map((profile) => {
                  const inUse = permits.some((p) => p.profileId === profile.id);
                  if (renaming?.id === profile.id) {
                    return (
                      <li key={profile.id} className="px-4 py-3" data-testid={`vehicle-${profile.id}`}>
                        <form
                          noValidate
                          onSubmit={(e) => {
                            e.preventDefault();
                            const name = renaming.name.trim();
                            if (name) renameVehicle.mutate({ id: profile.id, name });
                          }}
                        >
                          <Field label="Name" htmlFor={`rename-${profile.id}`}>
                            <input id={`rename-${profile.id}`} className={inputClass} maxLength={100} autoFocus value={renaming.name} onChange={(e) => setRenaming({ id: profile.id, name: e.target.value })} data-testid="input-rename-vehicle" />
                          </Field>
                          <div className="mt-3 flex gap-3">
                            <Button type="submit" size="tap" className="flex-1" disabled={renameVehicle.isPending || !renaming.name.trim()} data-testid="button-save-vehicle-name">Save</Button>
                            <Button type="button" size="tap" variant="outline" className="flex-1 bg-card" onClick={() => setRenaming(null)}>Cancel</Button>
                          </div>
                          {renameVehicle.isError && <InlineError>{errorMessage(renameVehicle.error)}</InlineError>}
                        </form>
                      </li>
                    );
                  }
                  return (
                    <li key={profile.id} className="flex items-center justify-between gap-3 px-4 py-3" data-testid={`vehicle-${profile.id}`}>
                      <span className="flex items-center gap-3">
                        <Truck className="h-6 w-6 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <span>
                          <span className="block font-bold">{profile.vehicleName || "Unnamed"}</span>
                          <span className="block text-sm text-muted-foreground">
                            {profile.vehicleType === "trailer" ? "Food trailer" : "Food truck"}
                            {profile.menuType ? ` · ${profile.menuType}` : ""}
                          </span>
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center">
                        <Button variant="ghost" size="tap" className="px-3 underline" onClick={() => { renameVehicle.reset(); setRenaming({ id: profile.id, name: profile.vehicleName || "" }); }} aria-label={`Rename ${profile.vehicleName || "vehicle"}`} data-testid={`button-rename-vehicle-${profile.id}`}>
                          Rename
                        </Button>
                        {!inUse && (
                          <Button variant="ghost" size="tap" className="px-3 text-destructive underline" disabled={removeVehicle.isPending} onClick={() => removeVehicle.mutate(profile.id)} aria-label={`Remove ${profile.vehicleName || "vehicle"}`} data-testid={`button-remove-vehicle-${profile.id}`}>
                            Remove
                          </Button>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {removeVehicle.isError && <div className="mt-3"><InlineError>{errorMessage(removeVehicle.error)}</InlineError></div>}
            <Button asChild size="tap" variant="outline" className="mt-3 w-full bg-card" data-testid="button-add-vehicle">
              <Link href="/onboarding">Add a truck or trailer</Link>
            </Button>
          </>
        )}
      </section>

      {usesPassword && <ChangePassword />}

      <section aria-labelledby="more-title" className="mt-6">
        <h2 id="more-title" className="text-lg font-bold">More</h2>
        <ul className="mt-3 divide-y overflow-hidden rounded-xl border bg-card">
          {RECOMMENDED_TOOLS.length > 0 && (
            <li>
              <Link href="/tools" className={rowClass} data-testid="link-recommended-tools">
                Recommended tools
                <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          )}
          {isAdmin && (
            <li>
              <Link href="/admin/sources" className={rowClass} data-testid="link-admin-sources">
                Town sources (staff)
                <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          )}
          {isAdmin && (
            <li>
              <Link href="/admin" className={rowClass} data-testid="link-admin">
                Staff tools
                <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          )}
          <li>
            <Link href="/privacy" className={rowClass}>
              Privacy Policy
              <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link href="/terms" className={rowClass}>
              Terms
              <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
          {config.supportEmail && (
            <li>
              <a href={`mailto:${config.supportEmail}`} className={rowClass} data-testid="link-support">
                <span>
                  Get help
                  <span className="block text-sm font-normal text-muted-foreground">{config.supportEmail}</span>
                </span>
                <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              </a>
            </li>
          )}
        </ul>
      </section>

      <Button size="tap" variant="outline" className="mt-6 w-full bg-card" disabled={isLoggingOut} onClick={() => logout()} data-testid="button-sign-out">
        {isLoggingOut ? "Signing out…" : "Sign out"}
      </Button>
    </AppShell>
  );
}

function ChangePassword() {
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [localError, setLocalError] = useState("");
  const change = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/auth/change-password", { currentPassword, newPassword });
    },
    onSuccess: () => {
      setCurrent("");
      setNew("");
    },
  });

  return (
    <section aria-labelledby="password-title" className="mt-6">
      <h2 id="password-title" className="text-lg font-bold">Password</h2>
      {change.isSuccess && (
        <p role="status" className="mt-2 rounded-lg border border-success/40 bg-success-soft p-3 font-bold text-success" data-testid="text-password-changed">
          Your password was changed.
        </p>
      )}
      {!open ? (
        <Button size="tap" variant="outline" className="mt-3 w-full bg-card" onClick={() => setOpen(true)} data-testid="button-open-change-password">
          Change my password
        </Button>
      ) : (
        <form
          className="mt-3 space-y-4 rounded-xl border bg-card p-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setLocalError("");
            if (!currentPassword) return setLocalError("Enter your current password.");
            if (newPassword.length < 8) return setLocalError("Choose a new password with at least 8 characters.");
            change.mutate();
          }}
        >
          <Field label="Current password" htmlFor="currentPassword">
            <input id="currentPassword" type="password" autoComplete="current-password" className={inputClass} value={currentPassword} onChange={(e) => setCurrent(e.target.value)} data-testid="input-current-password" />
          </Field>
          <Field label="New password" htmlFor="newPassword" hint="At least 8 characters.">
            <input id="newPassword" type="password" autoComplete="new-password" aria-describedby="newPassword-hint" className={inputClass} value={newPassword} onChange={(e) => setNew(e.target.value)} data-testid="input-new-password" />
          </Field>
          <InlineError>{localError || (change.isError ? errorMessage(change.error) : "")}</InlineError>
          <Button type="submit" size="tap" className="w-full" disabled={change.isPending} data-testid="button-change-password">
            {change.isPending ? "Saving…" : "Save new password"}
          </Button>
        </form>
      )}
    </section>
  );
}
