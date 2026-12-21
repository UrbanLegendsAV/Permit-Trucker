// Starts the production build with chosen settings, for tests that need their own server
// (upgrade behaviour, host settings). Uses the scratch database named by STARTUP_DATABASE_URL.
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import path from "node:path";

export const DB_URL = process.env.STARTUP_DATABASE_URL || "";
const ROOT = path.resolve(import.meta.dirname, "../..");
const BASE_PORT = Number(process.env.STARTUP_TEST_PORT || 5190);
let nextPort = BASE_PORT;

export function sql(statement: string): string {
  return execFileSync("psql", [DB_URL, "-v", "ON_ERROR_STOP=1", "-qAt", "-c", statement], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

/** Empty the scratch database and create the current tables. */
export function resetDatabase() {
  sql("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  execFileSync("npx", ["drizzle-kit", "push", "--force"], { cwd: ROOT, env: { ...process.env, DATABASE_URL: DB_URL }, stdio: "ignore" });
}

export interface RunningServer {
  base: string;
  log: () => string;
  stop: () => Promise<void>;
}

const BASE_ENV = {
  NODE_ENV: "production",
  SESSION_SECRET: "startup-tests-only-0123456789abcdef",
  ALLOW_INSECURE_COOKIES: "1",
  AUTH_REGISTER_MAX_PER_HOUR: "5000",
  API_RATE_LIMIT_PER_15_MIN: "100000",
};

function childEnv(extra: Record<string, string | undefined>): NodeJS.ProcessEnv {
  // Start from a clean slate so settings from the outer test run do not leak in.
  const env: NodeJS.ProcessEnv = { PATH: process.env.PATH, HOME: process.env.HOME, DATABASE_URL: DB_URL, ...BASE_ENV };
  for (const [key, value] of Object.entries(extra)) {
    if (value === undefined) delete env[key];
    else env[key] = value;
  }
  return env;
}

export async function startServer(extra: Record<string, string | undefined> = {}): Promise<RunningServer> {
  const port = nextPort++;
  let output = "";
  const child: ChildProcess = spawn("node", ["dist/index.cjs"], { cwd: ROOT, env: childEnv({ PORT: String(port), ...extra }) });
  child.stdout?.on("data", (chunk) => (output += chunk));
  child.stderr?.on("data", (chunk) => (output += chunk));
  const base = `http://localhost:${port}`;
  const stop = () =>
    new Promise<void>((resolve) => {
      if (child.exitCode !== null) return resolve();
      child.once("exit", () => resolve());
      child.kill();
    });
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`server exited early (${child.exitCode}):\n${output.slice(-2000)}`);
    try {
      const res = await fetch(base + "/api/config");
      if (res.ok) return { base, log: () => output, stop };
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  await stop();
  throw new Error(`server did not start:\n${output.slice(-2000)}`);
}

/** Runs the production build and waits for it to exit by itself. */
export function runToExit(extra: Record<string, string | undefined>, timeoutMs = 20_000): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve) => {
    let output = "";
    const child = spawn("node", ["dist/index.cjs"], { cwd: ROOT, env: childEnv({ PORT: String(nextPort++), ...extra }) });
    child.stdout?.on("data", (chunk) => (output += chunk));
    child.stderr?.on("data", (chunk) => (output += chunk));
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.once("exit", (code) => {
      clearTimeout(timer);
      resolve({ code, output });
    });
  });
}

export async function call(base: string, method: string, pathname: string, body?: unknown, headers: Record<string, string> = {}, cookie?: string) {
  const res = await fetch(base + pathname, {
    method,
    redirect: "manual",
    headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  const setCookie = res.headers.getSetCookie();
  const sessionCookie = setCookie.map((line) => line.split(";")[0]).find((pair) => pair.startsWith("pp.sid=") && pair !== "pp.sid=");
  return { status: res.status, json, text, setCookie, sessionCookie };
}
