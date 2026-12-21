import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Truck, Caravan } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/app/shell";
import { Field, InlineError, inputClass } from "@/components/app/states";
import { apiRequest, errorMessage, queryClient } from "@/lib/queryClient";
import { usePermitData } from "@/hooks/use-permit-data";
import { cn } from "@/lib/utils";

const KINDS = [
  { value: "truck", label: "Food truck", icon: Truck },
  { value: "trailer", label: "Food trailer", icon: Caravan },
] as const;

/** Add a truck or trailer. Used for the first one and for any added later. */
export default function OnboardingPage() {
  const [, navigate] = useLocation();
  const { profiles, permits } = usePermitData();
  const [vehicleType, setVehicleType] = useState<"truck" | "trailer" | "">("");
  const [vehicleName, setVehicleName] = useState("");
  const [menuType, setMenuType] = useState("");
  const [localError, setLocalError] = useState("");

  const save = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/profiles", {
        vehicleType,
        vehicleName: vehicleName.trim(),
        menuType: menuType.trim() || null,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/profiles"] });
      navigate(permits.length === 0 ? "/new-permit" : "/account");
    },
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setLocalError("");
    if (!vehicleType) return setLocalError("Choose food truck or food trailer.");
    if (!vehicleName.trim()) return setLocalError("Give it a name, like the name painted on the side.");
    save.mutate();
  }

  const first = profiles.length === 0;

  return (
    <AppShell title={first ? "Tell us about your truck or trailer" : "Add a truck or trailer"} back={first ? "/" : "/account"} hideNav>
      <form onSubmit={submit} noValidate className="space-y-6">
        <fieldset>
          <legend className="font-bold">Which one do you have?</legend>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {KINDS.map((kind) => (
              <label
                key={kind.value}
                className={cn(
                  "flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 bg-card p-3 text-center font-bold",
                  "has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
                  vehicleType === kind.value ? "border-primary bg-primary/5 text-primary" : "border-border",
                )}
                data-testid={`option-${kind.value}`}
              >
                <input type="radio" name="vehicleType" value={kind.value} className="sr-only" checked={vehicleType === kind.value} onChange={() => setVehicleType(kind.value)} />
                <kind.icon className="h-8 w-8" aria-hidden="true" />
                {kind.label}
              </label>
            ))}
          </div>
        </fieldset>

        <Field label="What is it called?" htmlFor="vehicleName" hint="The name your customers know.">
          <input id="vehicleName" className={inputClass} aria-describedby="vehicleName-hint" maxLength={100} autoComplete="organization" value={vehicleName} onChange={(e) => setVehicleName(e.target.value)} data-testid="input-vehicle-name" />
        </Field>

        <Field label="What do you sell? (optional)" htmlFor="menuType" hint="For example: tacos, coffee, barbecue.">
          <input id="menuType" className={inputClass} aria-describedby="menuType-hint" maxLength={100} value={menuType} onChange={(e) => setMenuType(e.target.value)} data-testid="input-menu-type" />
        </Field>

        <InlineError>{localError || (save.isError ? errorMessage(save.error) : "")}</InlineError>

        <Button type="submit" size="tap" className="w-full" disabled={save.isPending} data-testid="button-save-vehicle">
          {save.isPending ? "Saving…" : "Save and continue"}
        </Button>
      </form>
    </AppShell>
  );
}
