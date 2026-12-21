import { useState } from "react";
import { Link, useSearch } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { PublicShell } from "@/components/app/shell";
import { Field, InlineError, inputClass } from "@/components/app/states";
import { apiRequest, errorMessage } from "@/lib/queryClient";

export default function ResetPasswordPage() {
  const token = new URLSearchParams(useSearch()).get("token") ?? "";
  const [password, setPassword] = useState("");
  const [localError, setLocalError] = useState("");
  const reset = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/auth/reset-password", { token, password });
    },
  });

  if (!token) {
    return (
      <PublicShell>
        <h1 className="text-2xl font-bold">This link is not complete</h1>
        <p className="mt-2 text-muted-foreground">Open the link from your email again, or ask for a new one.</p>
        <Button asChild size="tap" className="mt-4 w-full">
          <Link href="/forgot-password">Ask for a new link</Link>
        </Button>
      </PublicShell>
    );
  }

  return (
    <PublicShell>
      <h1 className="text-2xl font-bold">Choose a new password</h1>
      {reset.isSuccess ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-success/40 bg-success-soft p-4" role="status" data-testid="text-reset-done">
            <p className="font-bold text-success">Your password was changed</p>
            <p className="mt-1">You can sign in with the new password now.</p>
          </div>
          <Button asChild size="tap" className="w-full" data-testid="button-go-sign-in">
            <Link href="/auth">Sign in</Link>
          </Button>
        </div>
      ) : (
        <form
          className="mt-4 space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setLocalError("");
            if (password.length < 8) return setLocalError("Choose a password with at least 8 characters.");
            reset.mutate();
          }}
        >
          <Field label="New password" htmlFor="password" hint="At least 8 characters.">
            <input id="password" type="password" autoComplete="new-password" aria-describedby="password-hint" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-new-password" />
          </Field>
          <InlineError>{localError || (reset.isError ? errorMessage(reset.error) : "")}</InlineError>
          <Button type="submit" size="tap" className="w-full" disabled={reset.isPending} data-testid="button-save-password">
            {reset.isPending ? "Saving…" : "Save new password"}
          </Button>
        </form>
      )}
    </PublicShell>
  );
}
