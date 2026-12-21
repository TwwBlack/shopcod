import { ImageOff } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export function SafeImage({
  src,
  alt,
  className,
  imageClassName,
  fit = "cover",
  fallback,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  imageClassName?: string;
  fit?: "cover" | "contain";
  fallback?: ReactNode;
}) {
  const [loading, setLoading] = useState(Boolean(src));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoading(Boolean(src));
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={cn("grid place-items-center bg-muted text-muted-foreground", className)}
        role="img"
        aria-label={alt}
      >
        {fallback ?? <ImageOff className="size-5" aria-hidden />}
      </div>
    );
  }

  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {loading ? <div className="absolute inset-0 animate-pulse bg-muted" aria-hidden /> : null}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setFailed(true);
        }}
        className={cn(
          "size-full",
          fit === "cover" ? "object-cover" : "object-contain",
          imageClassName,
        )}
      />
    </div>
  );
}
