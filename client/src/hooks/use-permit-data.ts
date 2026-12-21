import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Permit, Profile } from "@shared/schema";
import type { TownInfo } from "@/lib/permit-helpers";

/** Everything the home and permit screens need: vehicles, permits and towns. */
export function usePermitData() {
  const profiles = useQuery<Profile[]>({ queryKey: ["/api/profiles"] });
  const permits = useQuery<Permit[]>({ queryKey: ["/api/permits"] });
  const towns = useQuery<TownInfo[]>({ queryKey: ["/api/towns"], staleTime: 5 * 60_000 });

  const townsById = useMemo(() => {
    const map = new Map<string, TownInfo>();
    (towns.data ?? []).forEach((town) => map.set(town.id, town));
    return map;
  }, [towns.data]);

  return {
    profiles: profiles.data ?? [],
    permits: permits.data ?? [],
    towns: towns.data ?? [],
    townsById,
    isLoading: profiles.isLoading || permits.isLoading || towns.isLoading,
    error: profiles.error || permits.error || towns.error,
    refetch: () => {
      profiles.refetch();
      permits.refetch();
      towns.refetch();
    },
  };
}
