import type { Express, Request, Response } from "express";
import { authStorage } from "./storage";
import { isAuthenticatedFlexible, isReplitAuthEnabled, SESSION_COOKIE_NAME, sessionCookieOptions } from "./replitAuth";
import bcrypt from "bcrypt";
import rateLimit from "express-rate-limit";
import { createHash, randomBytes } from "crypto";
import { z } from "zod";
import { getAppBaseUrl, isEmailConfigured, sendEmail } from "../../lib/mailer";

const BCRYPT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

// The handful of passwords that are tried first by anyone guessing. Not a credential list.
const TOO_COMMON = new Set([
  "password", "password1", "password12", "password123", "passw0rd", "12345678", "123456789", "1234567890",
  "11111111", "00000000", "qwertyui", "qwerty123", "qwertyuiop", "iloveyou", "letmein1", "welcome1",
  "abc12345", "abcd1234", "admin123", "foodtruck", "permitpilot", "football", "baseball", "sunshine",
  "princess", "trustno1", "1q2w3e4r", "1qaz2wsx", "changeme",
]);

/** Plain-language reason a password is too easy to guess, or null when it is acceptable. */
export function weakPasswordReason(password: string, email?: string): string | null {
  const lower = password.toLowerCase();
  if (TOO_COMMON.has(lower) || /^(.)\1+$/.test(password)) {
    return "That password is too easy to guess. Please choose a different one.";
  }
  if (email && (lower === email.toLowerCase() || lower === email.toLowerCase().split("@")[0])) {
    return "Your password cannot be your email address. Please choose a different one.";
  }
  return null;
}

/** Addresses that get staff access from the host settings (OWNER_EMAIL, ADMIN_EMAILS). */
export function staffEmailsFromEnv(): Set<string> {
  const list = [process.env.OWNER_EMAIL ?? "", ...(process.env.ADMIN_EMAILS ?? "").split(",")];
  return new Set(list.map((e) => e.trim().toLowerCase()).filter(Boolean));
}

const emailField = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);
const passwordField = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(200, "Password is too long");

const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Enter your password").max(200),
});

const registerSchema = z.object({
  email: emailField,
  password: passwordField,
  firstName: z.string().trim().max(80).optional(),
  lastName: z.string().trim().max(80).optional(),
});

const forgotSchema = z.object({ email: emailField });
const resetSchema = z.object({ token: z.string().min(20).max(200), password: passwordField });
const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: passwordField });

// Sign-in attempts: 10 failed tries per 15 minutes per address, then a pause.
const limiterOptions = {
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
} as const;

function numberFromEnv(name: string, fallback: number): number {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const loginLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 15 * 60 * 1000,
  max: numberFromEnv("AUTH_LOGIN_MAX_ATTEMPTS", 10),
  skipSuccessfulRequests: true,
  message: { message: "Too many sign-in attempts. Please wait 15 minutes and try again." },
});

const registerLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 60 * 60 * 1000,
  max: numberFromEnv("AUTH_REGISTER_MAX_PER_HOUR", 20),
  message: { message: "Too many new accounts from this connection. Please try again later." },
});

const resetLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 60 * 60 * 1000,
  max: numberFromEnv("AUTH_RESET_MAX_PER_HOUR", 5),
  message: { message: "Too many reset requests. Please try again in an hour." },
});

// Wrong passwords per account, whatever address they come from. This slows guessing that is
// spread over many connections. It is counted in memory and forgotten after 15 minutes.
const ACCOUNT_WINDOW_MS = 15 * 60 * 1000;
const ACCOUNT_MAX_FAILURES = numberFromEnv("AUTH_LOGIN_MAX_PER_ACCOUNT", 20);
const accountFailures = new Map<string, { count: number; resetAt: number }>();

function accountIsPaused(email: string): boolean {
  const entry = accountFailures.get(email);
  if (!entry) return false;
  if (entry.resetAt <= Date.now()) {
    accountFailures.delete(email);
    return false;
  }
  return entry.count >= ACCOUNT_MAX_FAILURES;
}

function noteAccountFailure(email: string): void {
  const now = Date.now();
  if (accountFailures.size > 20_000) {
    accountFailures.forEach((entry, key) => {
      if (entry.resetAt <= now) accountFailures.delete(key);
    });
    if (accountFailures.size > 20_000) accountFailures.clear();
  }
  const entry = accountFailures.get(email);
  if (!entry || entry.resetAt <= now) accountFailures.set(email, { count: 1, resetAt: now + ACCOUNT_WINDOW_MS });
  else entry.count += 1;
}

// bcrypt hash of a throwaway string; not a credential. Only used to keep timing even.
const TIMING_PAD_HASH = "$2b$12$DflNSnHnu8lSgUtiilPRb.L29T.3Fb.khvMEYkrF69D8vCxRONItm";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function serializeUser(user: any) {
  if (!user) return user;
  const { passwordHash: _passwordHash, stripeCustomerId: _c, stripeSubscriptionId: _s, ...safeUser } = user;
  return safeUser;
}

// Start a fresh session id at sign-in so a pre-existing cookie cannot be reused.
function startSession(req: Request, userId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((regenErr) => {
      if (regenErr) return reject(regenErr);
      (req.session as any).userId = userId;
      (req.session as any).authProvider = "email";
      req.session.save((saveErr) => (saveErr ? reject(saveErr) : resolve()));
    });
  });
}

// Register auth-specific routes
export function registerAuthRoutes(app: Express): void {
  // What sign-in options this server offers (used by the sign-in screen)
  app.get("/api/auth/options", (_req, res) => {
    res.json({
      replitSignIn: isReplitAuthEnabled(),
      passwordResetByEmail: isEmailConfigured(),
    });
  });

  // Who is signed in, for the web app's first load. Answers 200 with `user: null`
  // for a signed-out visitor, so browsers do not log an error on public pages.
  app.get("/api/auth/session", (req: any, res, next) => {
    const signedOut = Object.create(res);
    signedOut.status = () => ({ json: () => res.json({ user: null }) });
    isAuthenticatedFlexible(req, signedOut, async () => {
      try {
        const user = req.user?.id ? await authStorage.getUser(req.user.id) : null;
        res.json({ user: user ? serializeUser(user) : null });
      } catch (error) {
        next(error);
      }
    });
  });

  // Get current authenticated user (supports both OIDC and email auth)
  app.get("/api/auth/user", isAuthenticatedFlexible, async (req: any, res) => {
    try {
      const userId = req.user?.id as string | undefined;
      if (!userId) return res.status(401).json({ message: "Not signed in" });
      const user = await authStorage.getUser(userId);
      if (!user) return res.status(401).json({ message: "Not signed in" });
      return res.json(serializeUser(user));
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "We could not load your account. Please try again." });
    }
  });

  // Email/password login
  app.post("/api/auth/login", loginLimiter, async (req: Request, res: Response) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0].message });
      }

      const { email, password } = parsed.data;
      if (accountIsPaused(email)) {
        return res.status(429).json({ message: "Too many sign-in attempts. Please wait 15 minutes and try again." });
      }
      const user = await authStorage.getUserByEmail(email);

      // Compare against a dummy hash when the account does not exist so the response
      // time does not reveal which emails are registered.
      const hash = user?.passwordHash || TIMING_PAD_HASH;
      const isValid = await bcrypt.compare(password, hash);
      if (!user || !user.passwordHash || !isValid) {
        noteAccountFailure(email);
        return res.status(401).json({ message: "That email and password do not match. Please try again." });
      }

      accountFailures.delete(email);
      await startSession(req, user.id);
      res.json({ message: "Signed in", user: serializeUser(user) });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "We could not sign you in. Please try again." });
    }
  });

  // Email/password registration
  app.post("/api/auth/register", registerLimiter, async (req: Request, res: Response) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0].message });
      }

      const { email, password, firstName, lastName } = parsed.data;
      const weak = weakPasswordReason(password, email);
      if (weak) return res.status(400).json({ message: weak });

      // Sign-up does not prove who owns an address. An address that the host settings
      // name as staff can therefore never be claimed here; it gets the same answer as
      // an address that is already taken. Staff accounts are made by the server itself
      // (OWNER_EMAIL + OWNER_PASSWORD) or with script/set-password.ts --create.
      const existingUser = await authStorage.getUserByEmail(email);
      if (existingUser || staffEmailsFromEnv().has(email)) {
        return res.status(400).json({ message: "An account with this email already exists. Try signing in instead." });
      }

      const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      const user = await authStorage.createUserWithPassword(email, passwordHash, firstName || undefined, lastName || undefined);

      await startSession(req, user.id);
      res.status(201).json({ message: "Account created", user: serializeUser(user) });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "We could not create your account. Please try again." });
    }
  });

  // Ask for a password reset link. Always answers the same way so it cannot be used
  // to find out which emails have accounts.
  app.post("/api/auth/forgot-password", resetLimiter, async (req: Request, res: Response) => {
    const genericAnswer = {
      message: "If an account exists for that email, we sent a link to reset the password. It works for one hour.",
      emailConfigured: isEmailConfigured(),
    };
    try {
      const parsed = forgotSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0].message });
      }
      if (!isEmailConfigured()) {
        return res.status(503).json({
          message: "Password reset by email is not set up yet. Please contact support to reset your password.",
          emailConfigured: false,
        });
      }

      const user = await authStorage.getUserByEmail(parsed.data.email);
      if (user) {
        const token = randomBytes(32).toString("hex");
        await authStorage.createPasswordResetToken(user.id, hashToken(token), new Date(Date.now() + RESET_TOKEN_TTL_MS));
        const link = `${getAppBaseUrl()}/reset-password?token=${token}`;
        // Not awaited: the answer must take the same time whether or not the account exists.
        void sendEmail({
          to: user.email ?? parsed.data.email,
          subject: "Reset your PermitPilot password",
          text: [
            "Someone asked to reset the password for your PermitPilot account.",
            "",
            `Open this link to choose a new password (it works for one hour): ${link}`,
            "",
            "If you did not ask for this, you can ignore this email. Your password will not change.",
          ].join("\n"),
        }).catch((error) => console.error("Password reset email could not be sent:", error?.message || error));
      }
      res.json(genericAnswer);
    } catch (error) {
      console.error("Forgot password error:", error);
      // Still answer generically; do not reveal anything about the account.
      res.json(genericAnswer);
    }
  });

  // Set a new password using a reset link
  app.post("/api/auth/reset-password", resetLimiter, async (req: Request, res: Response) => {
    try {
      const parsed = resetSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0].message });
      }
      const record = await authStorage.getPasswordResetToken(hashToken(parsed.data.token));
      if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
        return res.status(400).json({ message: "This reset link has expired or was already used. Please ask for a new one." });
      }
      const resetUser = await authStorage.getUser(record.userId);
      const weak = weakPasswordReason(parsed.data.password, resetUser?.email ?? undefined);
      if (weak) return res.status(400).json({ message: weak });
      const passwordHash = await bcrypt.hash(parsed.data.password, BCRYPT_ROUNDS);
      await authStorage.setPassword(record.userId, passwordHash);
      await authStorage.markPasswordResetTokensUsed(record.userId);
      await authStorage.destroySessionsForUser(record.userId);
      if (resetUser?.email) accountFailures.delete(resetUser.email.toLowerCase());
      res.json({ message: "Your password was changed. You can sign in now." });
    } catch (error) {
      console.error("Reset password error:", error);
      res.status(500).json({ message: "We could not change your password. Please try again." });
    }
  });

  // Change password while signed in
  app.post("/api/auth/change-password", isAuthenticatedFlexible, resetLimiter, async (req: any, res: Response) => {
    try {
      const parsed = changePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0].message });
      }
      const user = await authStorage.getUser(req.user.id);
      if (!user?.passwordHash) {
        return res.status(400).json({ message: "This account does not use a password." });
      }
      const ok = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
      if (!ok) {
        return res.status(400).json({ message: "Your current password is not correct." });
      }
      if (parsed.data.newPassword === parsed.data.currentPassword) {
        return res.status(400).json({ message: "Your new password must be different from the current one." });
      }
      const weak = weakPasswordReason(parsed.data.newPassword, user.email ?? undefined);
      if (weak) return res.status(400).json({ message: weak });
      await authStorage.setPassword(user.id, await bcrypt.hash(parsed.data.newPassword, BCRYPT_ROUNDS));
      // Any reset link already sent stops working, every other device is signed out,
      // and this device gets a fresh session.
      await authStorage.markPasswordResetTokensUsed(user.id);
      await authStorage.destroySessionsForUser(user.id);
      await startSession(req, user.id);
      res.json({ message: "Password changed. Other devices have been signed out." });
    } catch (error) {
      console.error("Change password error:", error);
      res.status(500).json({ message: "We could not change your password. Please try again." });
    }
  });

  // Remember that the signed-in person closed a "recommended tool" card.
  app.post("/api/me/dismissed-tools", isAuthenticatedFlexible, async (req: any, res: Response) => {
    try {
      const parsed = z.object({ toolId: z.string().regex(/^[a-z0-9-]{1,40}$/) }).safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: "Unknown tool." });
      const dismissedTools = await authStorage.dismissTool(req.user.id, parsed.data.toolId);
      res.json({ dismissedTools });
    } catch (error) {
      console.error("Dismiss tool error:", error);
      res.status(500).json({ message: "We could not save that. Please try again." });
    }
  });

  // Logout (handles both auth types)
  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        console.error("Logout error:", err);
        return res.status(500).json({ message: "We could not sign you out. Please try again." });
      }
      res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions());
      res.json({ message: "Signed out" });
    });
  });
}
