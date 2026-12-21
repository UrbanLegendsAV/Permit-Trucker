import { QueryClient, QueryFunction } from "@tanstack/react-query";

/** An error whose message is safe to show to the person using the app. */
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const FALLBACKS: Record<number, string> = {
  401: "Please sign in again.",
  403: "You do not have access to that.",
  404: "We could not find that.",
  413: "That file is too large.",
  429: "Too many tries. Please wait a few minutes and try again.",
};

async function toApiError(res: Response): Promise<ApiError> {
  let message = "";
  try {
    const body = await res.clone().json();
    if (body && typeof body.message === "string") message = body.message;
  } catch {
    // not JSON
  }
  if (!message || res.status >= 500) {
    message = FALLBACKS[res.status] ?? "Something went wrong on our side. Please try again.";
  }
  return new ApiError(res.status, message);
}

/** Message to show for any thrown error. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof TypeError) return "We could not reach the server. Check your connection and try again.";
  return "Something went wrong. Please try again.";
}

/**
 * The server says this person is no longer signed in (the session ran out, or the
 * password was changed on another device). Forget the cached account so the app sends
 * them to the sign-in page and back, instead of leaving a screen that cannot save.
 */
function noteSignedOut(url: string, status: number) {
  if (status === 401 && !url.startsWith("/api/auth/")) {
    queryClient.setQueryData(["/api/auth/session"], null);
  }
}

export async function apiRequest(method: string, url: string, data?: unknown): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: data !== undefined ? { "Content-Type": "application/json" } : {},
    body: data !== undefined ? JSON.stringify(data) : undefined,
    credentials: "include",
  });
  noteSignedOut(url, res.status);
  if (!res.ok) throw await toApiError(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: { on401: UnauthorizedBehavior }) => QueryFunction<T> =
  ({ on401 }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey.join("/") as string, { credentials: "include" });
    noteSignedOut(queryKey.join("/") as string, res.status);
    if (on401 === "returnNull" && res.status === 401) return null;
    if (!res.ok) throw await toApiError(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
      retry: false,
    },
    mutations: { retry: false },
  },
});
