import { useState } from "react";
import { ExternalLink, X } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { NOT_A_REQUIREMENT, RECOMMENDED_TOOLS, type RecommendedTool } from "@/lib/recommended-tools";

const key = (userId: string, toolId: string) => `permitpilot-tool-dismissed:${userId}:${toolId}`;

function wasDismissed(userId: string, toolId: string): boolean {
  try {
    return localStorage.getItem(key(userId, toolId)) === "1";
  } catch {
    return false;
  }
}

export function ToolDetails({ tool }: { tool: RecommendedTool }) {
  return (
    <>
      <p className="text-sm font-bold text-muted-foreground" data-testid="text-tool-label">{NOT_A_REQUIREMENT}</p>
      <p className="mt-1 font-bold">{tool.name}</p>
      <p>{tool.description}</p>
      <a href={tool.url} target="_blank" rel="noopener" className="mt-1 inline-flex min-h-12 items-center gap-1 font-bold text-primary underline" data-testid={`link-tool-${tool.id}`}>
        Visit {tool.name}
        <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
      <p className="text-sm text-muted-foreground" data-testid="text-tool-disclosure">{tool.disclosure}</p>
    </>
  );
}

/**
 * Small, closable card for the bottom of the home screen. Closing is saved to the
 * person's account, so it stays closed on every device. It is also kept in the browser
 * in case the save does not get through.
 */
export function HomeToolCard({ userId, dismissed = [] }: { userId: string; dismissed?: string[] | null }) {
  const tool = RECOMMENDED_TOOLS.find((t) => t.showOnHome);
  const [hidden, setHidden] = useState(() => (tool ? wasDismissed(userId, tool.id) : true));
  if (!tool || hidden || (dismissed ?? []).includes(tool.id)) return null;
  return (
    <aside aria-label="Recommended tool" className="relative mt-10 rounded-xl border bg-card p-4 pr-14" data-testid="card-recommended-tool">
      <button
        type="button"
        className="absolute right-1 top-1 flex h-12 w-12 items-center justify-center rounded-lg text-muted-foreground"
        aria-label={`Hide the ${tool.name} recommendation`}
        onClick={() => {
          try {
            localStorage.setItem(key(userId, tool.id), "1");
          } catch {
            // storage unavailable: hide for this visit only
          }
          setHidden(true);
          apiRequest("POST", "/api/me/dismissed-tools", { toolId: tool.id })
            .then(() => queryClient.invalidateQueries({ queryKey: ["/api/auth/session"] }))
            .catch(() => {
              // still hidden in this browser
            });
        }}
        data-testid="button-dismiss-tool"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
      <ToolDetails tool={tool} />
    </aside>
  );
}
