import { useState } from "react";
import { Link, useSearch } from "wouter";
import { Button } from "@/components/ui/button";
import { PublicShell } from "@/components/app/shell";
import { Field, InlineError, inputClass } from "@/components/app/states";
import { useAuth } from "@/hooks/use-auth";
import { useConfig } from "@/hooks/use-config";
import { errorMessage } from "@/lib/queryClient";

export default function AuthPage() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const [mode, setMode] = useState<"login" | "register">(params.get("mode") === "register" ? "register" : "login");
  const { login, isLoggingIn, loginError, register, isRegistering, registerError } = useAuth();
  const { config } = useConfig();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [localError, setLocalError] = useState("");

  const isRegister = mode === "register";
  const busy = isLoggingIn || isRegistering;
  const serverError = isRegister ? registerError : loginError;
  const error = localError || (serverError ? errorMessage(serverError) : "");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setLocalError("");
    if (!email.trim()) return setLocalError("Enter your email address.");
    if (isRegister && password.length < 8) return setLocalError("Choose a password with at least 8 characters.");
    if (!password) return setLocalError("Enter your password.");
    if (isRegister) register({ email: email.trim(), password, firstName: firstName.trim() || undefined });
    else login({ email: email.trim(), password });
  }

  function switchMode(next: "login" | "register") {
    setMode(next);
    setLocalError("");
  }

  return (
    <PublicShell showSignIn={false}>
      <h1 className="text-2xl font-bold" data-testid="text-auth-title">
        {isRegister ? "Create your account" : "Sign in"}
      </h1>
      <p className="mt-1 text-muted-foreground">
        {isRegister ? "Free to use. You only need an email address." : "Welcome back."}
      </p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-4" aria-describedby={error ? "auth-error" : undefined}>
        {isRegister && (
          <Field label="First name (optional)" htmlFor="firstName">
            <input id="firstName" className={inputClass} autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} data-testid="input-first-name" />
          </Field>
        )}
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" inputMode="email" autoCapitalize="none" autoComplete="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-email" />
        </Field>
        <Field label="Password" htmlFor="password" hint={isRegister ? "At least 8 characters." : undefined}>
          <input
            id="password"
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            aria-describedby={isRegister ? "password-hint" : undefined}
            className={inputClass}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            data-testid="input-password"
          />
        </Field>
        <InlineError id="auth-error">{error}</InlineError>
        <Button type="submit" size="tap" className="w-full" disabled={busy} data-testid="button-submit-auth">
          {busy ? "One moment…" : isRegister ? "Create account" : "Sign in"}
        </Button>
        {isRegister && (
          <p className="text-sm text-muted-foreground">
            By creating an account you agree to the{" "}
            <Link href="/terms" className="font-medium text-primary underline">Terms</Link> and{" "}
            <Link href="/privacy" className="font-medium text-primary underline">Privacy Policy</Link>.
          </p>
        )}
      </form>

      <div className="mt-4 space-y-1">
        {!isRegister && (
          <Link href="/forgot-password" className="flex min-h-12 items-center font-bold text-primary underline" data-testid="link-forgot-password">
            Forgot your password?
          </Link>
        )}
        <button
          type="button"
          className="flex min-h-12 w-full items-center text-left font-bold text-primary underline"
          onClick={() => switchMode(isRegister ? "login" : "register")}
          data-testid="button-switch-auth-mode"
        >
          {isRegister ? "I already have an account" : "New here? Create an account"}
        </button>
        {config.replitSignIn && !isRegister && (
          <a href="/api/login" className="flex min-h-12 items-center font-bold text-primary underline" data-testid="link-other-sign-in">
            Sign in the way I used to (Replit account)
          </a>
        )}
      </div>
    </PublicShell>
  );
}
