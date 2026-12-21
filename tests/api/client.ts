// Tiny HTTP client with a cookie jar, for the API tests.
export const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:5000";

export class Session {
  private cookies = new Map<string, string>();
  constructor(private extraHeaders: Record<string, string> = {}) {}

  async request(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const res = await fetch(BASE_URL + path, {
      method,
      redirect: "manual",
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(this.cookies.size ? { Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ") } : {}),
        ...this.extraHeaders,
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(";");
      const idx = pair.indexOf("=");
      const name = pair.slice(0, idx).trim();
      const value = pair.slice(idx + 1).trim();
      if (value === "" || /expires=Thu, 01 Jan 1970/i.test(line)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      /* not JSON */
    }
    return { status: res.status, json, text, headers: res.headers };
  }

  cookieHeader = () => [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");

  get = (path: string, headers?: Record<string, string>) => this.request("GET", path, undefined, headers);
  post = (path: string, body: unknown = {}, headers?: Record<string, string>) => this.request("POST", path, body, headers);
  patch = (path: string, body: unknown = {}, headers?: Record<string, string>) => this.request("PATCH", path, body, headers);
  del = (path: string, headers?: Record<string, string>) => this.request("DELETE", path, undefined, headers);
}

let counter = 0;
export function uniqueEmail(prefix = "user") {
  counter += 1;
  return `${prefix}.${Date.now()}.${counter}.${Math.floor(Math.random() * 1e6)}@example.com`;
}

export const TEST_PASSWORD = "correct horse battery";

export async function newUser(prefix = "user") {
  const session = new Session();
  const email = uniqueEmail(prefix);
  const res = await session.post("/api/auth/register", { email, password: TEST_PASSWORD, firstName: "Test" });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${res.text}`);
  return { session, email, id: res.json.user.id as string };
}

export async function ownerSession() {
  const email = process.env.OWNER_EMAIL;
  const password = process.env.OWNER_PASSWORD;
  if (!email || !password) throw new Error("OWNER_EMAIL / OWNER_PASSWORD must be set for the API tests");
  const session = new Session();
  const res = await session.post("/api/auth/login", { email, password });
  if (res.status !== 200) throw new Error(`owner login failed: ${res.status} ${res.text}`);
  return session;
}

export async function firstTown() {
  const res = await new Session().get("/api/towns");
  return res.json.find((t: any) => t.townName === "Danbury") || res.json[0];
}
