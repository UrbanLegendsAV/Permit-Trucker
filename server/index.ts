import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { seedTowns } from "./seed";
import { runMigrations } from "./db";
import { installErrorLogCapture, patchConsoleError, installProcessErrorHandlers, logAppError, getErrorLogPath } from "./lib/error-log-service";
import { startBackgroundJobs } from "./lib/background-jobs-service";
import { applySecurityMiddleware, jsonBodyLimitFor } from "./lib/security";

installErrorLogCapture();
patchConsoleError();
installProcessErrorHandlers();

function validateEnvironment() {
  const requiredEnvVars: string[] = [];
  const optionalEnvVars = ["GOOGLE_API_KEY", "DATALAB_API_KEY", "SENDGRID_API_KEY", "EMAIL_FROM", "APP_BASE_URL"];
  const missing: string[] = [];
  const missingOptional: string[] = [];
  
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      missing.push(envVar);
    }
  }
  for (const envVar of optionalEnvVars) {
    if (!process.env[envVar]) {
      missingOptional.push(envVar);
    }
  }
  
  if (missing.length > 0) {
    console.error("========================================");
    console.error("CRITICAL: MISSING REQUIRED API KEYS");
    console.error("========================================");
    console.error(`The following environment variables are not set: ${missing.join(", ")}`);
    console.error("AI features (document parsing, town research) will not work.");
    console.error("Please set these in the Secrets tab.");
    console.error("========================================");
  }
  if (missingOptional.length > 0) {
    console.warn(`[ENV] Optional settings not set: ${missingOptional.join(", ")}. The features that need them stay off. See docs/LAUNCH_REPORT.md.`);
  }
  if (process.env.NODE_ENV === "production" && !(process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16)) {
    console.error("[ENV] SESSION_SECRET must be set (16+ random characters) in production. The server will not start without it.");
    process.exit(1);
  }
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_INSECURE_COOKIES === "1") {
    console.warn("[ENV] ALLOW_INSECURE_COOKIES=1: sign-in cookies are not marked Secure. Only use this for local testing.");
  }
  if (process.env.NODE_ENV === "production" && process.env.EMAIL_OUTBOX_FILE) {
    console.warn("[ENV] EMAIL_OUTBOX_FILE is set: emails are written to a file and NOT sent. Only use this for testing.");
  }
}

validateEnvironment();

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

applySecurityMiddleware(app);

// Most requests are small JSON. Only the routes that carry a document (as base64)
// are allowed a larger body.
const jsonParser = (limit: string) =>
  express.json({
    limit,
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  });
const smallJson = jsonParser("200kb");
const largeJson = jsonParser("20mb");
app.use((req, res, next) => (jsonBodyLimitFor(req.path) === "large" ? largeJson : smallJson)(req, res, next));

app.use(express.urlencoded({ extended: false, limit: "200kb" }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, _res, next) => {
  req.headers["x-request-id"] = req.headers["x-request-id"] || crypto.randomUUID();
  next();
});

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        // Only log summary to avoid massive base64 data dumps
        if (Array.isArray(capturedJsonResponse)) {
          logLine += ` :: [${capturedJsonResponse.length} items]`;
        } else if (typeof capturedJsonResponse === 'object' && capturedJsonResponse !== null) {
          const keys = Object.keys(capturedJsonResponse);
          logLine += ` :: {${keys.slice(0, 5).join(', ')}${keys.length > 5 ? '...' : ''}}`;
        } else {
          const jsonStr = JSON.stringify(capturedJsonResponse);
          logLine += ` :: ${jsonStr.length > 100 ? jsonStr.substring(0, 100) + '...' : jsonStr}`;
        }
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  await runMigrations();
  await registerRoutes(httpServer, app);
  await seedTowns();
  startBackgroundJobs();

  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    // Never send internal error text to the browser for server faults.
    const message =
      err.type === "entity.too.large" || status === 413
        ? "That file is too large. Please use a smaller file."
        : err.code === "LIMIT_FILE_SIZE"
          ? "That image is too large. The limit is 5 MB."
          : status >= 500
            ? "Something went wrong on our side. Please try again."
            : err.message || "Request could not be completed.";

    logAppError(message, err, {
      source: "express.middleware",
      statusCode: status,
      path: req.path,
      method: req.method,
      userId: (req.user as { id?: string } | undefined)?.id ?? null,
      requestId: (req.headers["x-request-id"] as string | undefined) ?? null,
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (res.headersSent) return;
    res.status(err.code === "LIMIT_FILE_SIZE" ? 413 : status).json({ message });
  });

  // Unknown API paths answer with JSON, not the web page.
  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ message: "Not found" });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
      log(`error log file: ${getErrorLogPath()}`, "errors");
    },
  );
})();
