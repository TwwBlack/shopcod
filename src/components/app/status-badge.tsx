import { integrationStatusLabels } from "@/config/integrations";
import { cn } from "@/lib/utils";

const toneClasses: Record<string, string> = {
  success: "bg-success/12 text-success border-success/30",
  warning: "bg-warning/12 text-warning border-warning/30",
  destructive: "bg-destructive/10 text-destructive border-destructive/30",
  info: "bg-primary/10 text-primary border-primary/30",
  muted: "bg-muted text-muted-foreground border-border",
};

export function IntegrationStatusBadge({
  status,
  className,
}: {
  status: string | null | undefined;
  className?: string;
}) {
  const info = integrationStatusLabels[status ?? "not_configured"] ?? integrationStatusLabels["not_configured"]!;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        toneClasses[info.tone] ?? toneClasses["muted"],
        className,
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {info.label}
    </span>
  );
}
