import { useQuery } from "@tanstack/react-query";

export interface AppConfig {
  features: { directory: boolean; badges: boolean; billing: boolean; autofill: boolean };
  supportEmail: string | null;
  replitSignIn: boolean;
  legalReviewed: boolean;
}

const OFF: AppConfig = {
  features: { directory: false, badges: false, billing: false, autofill: false },
  supportEmail: null,
  replitSignIn: false,
  legalReviewed: false,
};

/** Settings from the server. Until they load, every optional feature counts as off. */
export function useConfig() {
  const { data, isLoading } = useQuery<AppConfig>({ queryKey: ["/api/config"], staleTime: 5 * 60_000 });
  return { config: data ?? OFF, isLoading };
}
