import { useState } from "react";
import { Link } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { PublicShell } from "@/components/app/shell";
import { Field, InlineError, inputClass } from "@/components/app/states";
import { apiRequest, errorMessage } from "@/lib/queryClient";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const request = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/auth/forgot-password", { email: email.trim() });
      return (await res.json()).message as string;
    },
  });

  return (
    <PublicShell>
      <h1 className="text-2xl font-bold">Reset your password</h1>
      {request.isSuccess ? (
        <div className="mt-4 rounded-xl border border-success/40 bg-success-soft p-4" role="status" data-testid="text-reset-sent">
          <p className="font-bold text-success">Check your email</p>
          <p className="mt-1">{request.data}</p>
        </div>
      ) : (
        <form
          className="mt-4 space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            request.mutate();
          }}
        >
          <p className="text-muted-foreground">Enter the email you signed up with. We will send you a link to choose a new password.</p>
          <Field label="Email" htmlFor="email">
            <input id="email" type="email" inputMode="email" autoCapitalize="none" autoComplete="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-email" />
          </Field>
          <InlineError>{request.isError ? errorMessage(request.error) : ""}</InlineError>
          <Button type="submit" size="tap" className="w-full" disabled={request.isPending} data-testid="button-send-reset">
            {request.isPending ? "Sending…" : "Send me a reset link"}
          </Button>
        </form>
      )}
      <Link href="/auth" className="mt-4 flex min-h-12 items-center font-bold text-primary underline">
        Back to sign in
      </Link>
    </PublicShell>
  );
}
