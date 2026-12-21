import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { User } from "@shared/models/auth";
import { apiRequest } from "@/lib/queryClient";

interface LoginCredentials {
  email: string;
  password: string;
}

interface RegisterCredentials extends LoginCredentials {
  firstName?: string;
  lastName?: string;
}

/** Only allow going back to a page inside this app after sign-in. */
export function safeNextPath(raw: string | null): string {
  if (!raw) return "/";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || raw.includes("://")) return "/";
  return raw;
}

function goNext() {
  const next = new URLSearchParams(window.location.search).get("next");
  window.location.assign(safeNextPath(next));
}

export function useAuth() {
  const queryClient = useQueryClient();
  const { data: user, isLoading, error: sessionError, refetch: retrySession } = useQuery<User | null>({
    queryKey: ["/api/auth/session"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/auth/session");
      return ((await res.json()).user ?? null) as User | null;
    },
    staleTime: 1000 * 60 * 5,
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/auth/logout");
    },
    onSettled: () => {
      queryClient.clear();
      window.location.assign("/");
    },
  });

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginCredentials) => {
      const res = await apiRequest("POST", "/api/auth/login", credentials);
      return (await res.json()).user as User;
    },
    onSuccess: goNext,
  });

  const registerMutation = useMutation({
    mutationFn: async (credentials: RegisterCredentials) => {
      const res = await apiRequest("POST", "/api/auth/register", credentials);
      return (await res.json()).user as User;
    },
    onSuccess: goNext,
  });

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    /** Set when the server could not say who is signed in (not the same as signed out). */
    sessionError: user === undefined ? sessionError : null,
    retrySession,
    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
    login: loginMutation.mutate,
    isLoggingIn: loginMutation.isPending,
    loginError: loginMutation.error,
    register: registerMutation.mutate,
    isRegistering: registerMutation.isPending,
    registerError: registerMutation.error,
  };
}
