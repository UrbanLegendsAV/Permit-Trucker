import * as client from "openid-client";
import { Strategy, type VerifyFunction } from "openid-client/passport";

import passport from "passport";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import memoize from "memoizee";
import connectPg from "connect-pg-simple";
import { randomBytes } from "crypto";
import { authStorage } from "./storage";
import { insecureCookiesAllowed } from "../../lib/test-switches";

const getOidcConfig = memoize(
  async () => {
    return await client.discovery(
      new URL(process.env.ISSUER_URL ?? "https://replit.com/oidc"),
      process.env.REPL_ID!
    );
  },
  { maxAge: 3600 * 1000 }
);

// Replit sign-in is only available when the app runs on Replit (REPL_ID is set).
// Everywhere else the app uses email + password only.
export function isReplitAuthEnabled(): boolean {
  return Boolean(process.env.REPL_ID);
}

export const SESSION_COOKIE_NAME = "pp.sid";

function resolveSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET must be set to a random string of at least 16 characters in production."
    );
  }
  console.warn("[auth] SESSION_SECRET not set. Using a temporary secret; sign-ins will not survive a restart.");
  return randomBytes(32).toString("hex");
}

// Cookies are marked Secure in production. ALLOW_INSECURE_COOKIES=1 exists only so the
// production build can be tested on http://localhost. It is ignored when APP_BASE_URL is
// an https:// address (see server/lib/test-switches.ts).
export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && !insecureCookiesAllowed(),
    sameSite: "lax" as const,
    path: "/",
  };
}

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  return session({
    name: SESSION_COOKIE_NAME,
    secret: resolveSessionSecret(),
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      ...sessionCookieOptions(),
      maxAge: sessionTtl,
    },
  });
}

function updateUserSession(
  user: any,
  tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers
) {
  user.claims = tokens.claims();
  user.access_token = tokens.access_token;
  user.refresh_token = tokens.refresh_token;
  user.expires_at = user.claims?.exp;
}

async function upsertUser(claims: any) {
  await authStorage.upsertUser({
    id: claims["sub"],
    email: claims["email"],
    firstName: claims["first_name"],
    lastName: claims["last_name"],
    profileImageUrl: claims["profile_image_url"],
  });
}

/**
 * How many proxies sit between the internet and this server. The visitor's address
 * (used for sign-in limits) is read from the X-Forwarded-For header that many hops back.
 * Default 1 (one hosting proxy, as on Replit). Set TRUST_PROXY=0 when the server is
 * reached directly, otherwise a visitor could fake their address and dodge the limits.
 */
export function trustProxySetting(): number {
  const raw = process.env.TRUST_PROXY;
  if (raw === undefined || raw.trim() === "") return 1;
  const hops = Number(raw);
  return Number.isInteger(hops) && hops >= 0 && hops <= 10 ? hops : 1;
}

export async function setupAuth(app: Express) {
  app.set("trust proxy", trustProxySetting());
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  passport.serializeUser((user: Express.User, cb) => cb(null, user));
  passport.deserializeUser((user: Express.User, cb) => cb(null, user));

  if (!isReplitAuthEnabled()) {
    // Not on Replit: no third-party sign-in. Keep the old URLs from dead-ending.
    app.get("/api/login", (_req, res) => res.redirect("/auth"));
    app.get("/api/callback", (_req, res) => res.redirect("/auth"));
    app.get("/api/logout", (req, res) => {
      req.session.destroy(() => {
        res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions());
        res.redirect("/");
      });
    });
    return;
  }

  const config = await getOidcConfig();

  const verify: VerifyFunction = async (
    tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers,
    verified: passport.AuthenticateCallback
  ) => {
    const user = {};
    updateUserSession(user, tokens);
    await upsertUser(tokens.claims());
    verified(null, user);
  };

  // Keep track of registered strategies
  const registeredStrategies = new Set<string>();

  // Helper function to ensure strategy exists for a domain
  const ensureStrategy = (domain: string) => {
    const strategyName = `replitauth:${domain}`;
    if (!registeredStrategies.has(strategyName)) {
      const strategy = new Strategy(
        {
          name: strategyName,
          config,
          scope: "openid email profile offline_access",
          callbackURL: `https://${domain}/api/callback`,
        },
        verify
      );
      passport.use(strategy);
      registeredStrategies.add(strategyName);
    }
  };

  app.get("/api/login", (req, res, next) => {
    ensureStrategy(req.hostname);
    passport.authenticate(`replitauth:${req.hostname}`, {
      prompt: "login consent",
      scope: ["openid", "email", "profile", "offline_access"],
    })(req, res, next);
  });

  app.get("/api/callback", (req, res, next) => {
    ensureStrategy(req.hostname);
    passport.authenticate(`replitauth:${req.hostname}`, {
      successReturnToOrRedirect: "/",
      failureRedirect: "/api/login",
    })(req, res, next);
  });

  app.get("/api/logout", (req, res) => {
    req.logout(() => {
      res.redirect(
        client.buildEndSessionUrl(config, {
          client_id: process.env.REPL_ID!,
          post_logout_redirect_uri: `${req.protocol}://${req.hostname}`,
        }).href
      );
    });
  });
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  const user = req.user as any;

  if (!req.isAuthenticated() || !user.expires_at) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const now = Math.floor(Date.now() / 1000);
  if (now <= user.expires_at) {
    return next();
  }

  const refreshToken = user.refresh_token;
  if (!refreshToken) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  try {
    const config = await getOidcConfig();
    const tokenResponse = await client.refreshTokenGrant(config, refreshToken);
    updateUserSession(user, tokenResponse);
    return next();
  } catch (error) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }
};

// Flexible auth middleware that supports both OIDC and email/password auth
export const isAuthenticatedFlexible: RequestHandler = async (req, res, next) => {
  // Email + password sign-in keeps the user id in the session.
  // Either way, downstream code can rely on req.user.id and req.user.claims.sub.
  const sessionUserId = (req.session as any)?.userId as string | undefined;
  if (sessionUserId) {
    (req as any).user = { id: sessionUserId, claims: { sub: sessionUserId }, authProvider: "email" };
    return next();
  }
  
  // Fall back to OIDC auth check
  const user = req.user as any;
  if (req.isAuthenticated() && user?.expires_at) {
    if (user.claims?.sub) user.id = user.claims.sub;
    const now = Math.floor(Date.now() / 1000);
    if (now <= user.expires_at) {
      return next();
    }

    const refreshToken = user.refresh_token;
    if (refreshToken) {
      try {
        const config = await getOidcConfig();
        const tokenResponse = await client.refreshTokenGrant(config, refreshToken);
        updateUserSession(user, tokenResponse);
        return next();
      } catch (error) {
        // Fall through to unauthorized
      }
    }
  }
  
  return res.status(401).json({ message: "Unauthorized" });
};
