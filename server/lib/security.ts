import type { Express, NextFunction, Request, Response } from "express";
import helmet from "helmet";
import compression from "compression";
import { insecureCookiesAllowed } from "./test-switches";
import { trustProxySetting } from "../replit_integrations/auth/replitAuth";

// Routes that receive a document as base64 inside JSON.
const LARGE_BODY_PATTERNS: RegExp[] = [
  /^\/api\/profiles\/[^/]+$/,
  /^\/api\/profiles\/[^/]+\/parse-past-permit$/,
  /^\/api\/documents\/parse-gemini$/,
  /^\/api\/submissions\/pdf-fill$/,
  /^\/api\/admin\/forms\/[^/]+\/upload$/,
  /^\/api\/admin\/towns\/[^/]+\/forms$/,
  /^\/api\/admin\/town-forms\/[^/]+$/,
  /^\/api\/admin\/import-trucks$/,
];

export function jsonBodyLimitFor(path: string): "small" | "large" {
  // Documents can only be sent by ordinary users while the document features are on.
  if (!path.startsWith("/api/admin/") && process.env.FEATURE_AUTOFILL !== "true") return "small";
  return LARGE_BODY_PATTERNS.some((pattern) => pattern.test(path)) ? "large" : "small";
}

// Requests that come from other servers, not from a signed-in browser.
const CROSS_SITE_EXEMPT = new Set(["/api/billing/webhook", "/api/email/inbound"]);

/**
 * Cross-site request check. Browsers attach an Origin header to every state-changing
 * fetch and form post. If it is present and names a different site, refuse the request.
 * Together with SameSite=Lax cookies this stops another website from acting as a
 * signed-in user.
 */
export function rejectCrossSiteWrites(req: Request, res: Response, next: NextFunction) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
  if (!req.path.startsWith("/api") || CROSS_SITE_EXEMPT.has(req.path)) return next();

  const origin = req.headers.origin;
  if (!origin) return next(); // non-browser client; carries no browser cookies of a victim

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return res.status(403).json({ message: "Request blocked." });
  }
  // The forwarded host is only believed when a proxy is expected in front (TRUST_PROXY > 0).
  const forwardedHost =
    trustProxySetting() > 0 ? (req.headers["x-forwarded-host"] as string | undefined)?.split(",")[0]?.trim() : undefined;
  const host = forwardedHost || req.headers.host;
  if (originHost !== host) {
    return res.status(403).json({ message: "Request blocked." });
  }
  next();
}

export function applySecurityMiddleware(app: Express) {
  app.disable("x-powered-by");
  app.set("trust proxy", trustProxySetting());
  // Smaller downloads on phone connections.
  app.use(compression());

  const isProd = process.env.NODE_ENV === "production";
  app.use(
    helmet({
      // The development server injects inline scripts for hot reload, so the content
      // policy is only enforced on the production build.
      contentSecurityPolicy: isProd
        ? {
            useDefaults: true,
            directives: {
              "default-src": ["'self'"],
              "script-src": ["'self'"],
              "style-src": ["'self'", "'unsafe-inline'"],
              "img-src": ["'self'", "data:", "blob:", "https://*.tile.openstreetmap.org"],
              "font-src": ["'self'", "data:"],
              "connect-src": ["'self'", "https://nominatim.openstreetmap.org"],
              "frame-src": ["'self'", "blob:"],
              "object-src": ["'none'"],
              "frame-ancestors": ["'none'"],
              "form-action": ["'self'"],
              "base-uri": ["'self'"],
              "upgrade-insecure-requests": null,
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
      // Only tell browsers to insist on HTTPS when cookies are Secure too.
      strictTransportSecurity: isProd && !insecureCookiesAllowed(),
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    })
  );
  app.use((_req, res, next) => {
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), payment=()");
    next();
  });
  app.use(rejectCrossSiteWrites);
}
