import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";

export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="container-page flex h-16 items-center justify-between">
        <Link to="/" aria-label="Vendra — página inicial">
          <BrandMark />
        </Link>
        <ThemeToggle />
      </header>
      <main className="container-page flex flex-1 items-center justify-center py-10">
        <div className="w-full max-w-md">
          <div className="surface-panel p-6 md:p-8">
            <h1 className="font-display text-2xl font-semibold">{title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{description}</p>
            <div className="mt-6">{children}</div>
          </div>
          {footer ? <div className="mt-4 text-center text-sm">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
