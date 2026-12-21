import { AppShell } from "@/components/app/shell";
import { Card, EmptyState } from "@/components/app/states";
import { ToolDetails } from "@/components/app/tool-card";
import { RECOMMENDED_TOOLS } from "@/lib/recommended-tools";

export default function ToolsPage() {
  return (
    <AppShell title="Recommended tools" back="/account">
      <p className="-mt-2 mb-4 text-muted-foreground">
        Tools we think are useful for running a food truck. None of them are needed for a permit.
      </p>
      {RECOMMENDED_TOOLS.length === 0 ? (
        <EmptyState title="Nothing here right now" />
      ) : (
        <ul className="space-y-3">
          {RECOMMENDED_TOOLS.map((tool) => (
            <li key={tool.id}>
              <Card data-testid={`tool-${tool.id}`}>
                <ToolDetails tool={tool} />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
