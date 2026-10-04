import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

export function StarRating({
  value,
  onChange,
  size = "md",
}: {
  value: number | null;
  onChange?: (value: number) => void;
  size?: "sm" | "md";
}) {
  const icon = size === "sm" ? "size-4" : "size-7";
  return (
    <div className="flex items-center gap-1" role={onChange ? "radiogroup" : undefined} aria-label="Nota">
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = (value ?? 0) >= n;
        const star = <Star className={cn(icon, filled ? "fill-primary text-primary" : "text-muted-foreground")} aria-hidden />;
        return onChange ? (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} estrela${n > 1 ? "s" : ""}`}
            onClick={() => onChange(n)}
            className="rounded p-0.5 transition-transform hover:scale-110"
          >
            {star}
          </button>
        ) : (
          <span key={n}>{star}</span>
        );
      })}
    </div>
  );
}
