import { cn } from "@/lib/utils";

export function BrandMark({ className, label = true }: { className?: string; label?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground"
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M4 5.5h11.5a4.5 4.5 0 0 1 0 9H9l-5 4.5V5.5Z" strokeLinejoin="round" />
          <path d="M9.5 9.8 11.8 12l3.2-3.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {label ? (
        <span className="font-display text-lg font-semibold tracking-tight">Vendra</span>
      ) : null}
    </span>
  );
}
