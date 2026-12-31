import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, CreditCard, LayoutDashboard, LifeBuoy, Settings, Users, Webhook } from "lucide-react";

import { NotificationBell } from "@/components/app/notification-bell";
import { LoadingState } from "@/components/app/states";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { isPlatformAdmin } from "@/lib/admin.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminLayout,
});

const items = [
  { to: "/admin", label: "Visão geral", icon: LayoutDashboard },
  { to: "/admin/ia", label: "Consumo de IA", icon: LayoutDashboard },
  { to: "/admin/usuarios", label: "Usuários", icon: Users },
  { to: "/admin/assinaturas", label: "Assinaturas", icon: CreditCard },
  { to: "/admin/webhooks", label: "Webhooks", icon: Webhook },
  { to: "/admin/suporte", label: "Suporte", icon: LifeBuoy },
  { to: "/admin/notificacoes", label: "Notificações", icon: Bell },
  { to: "/admin/configuracoes", label: "Configurações", icon: Settings },
];

function AdminLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const checkAdmin = useServerFn(isPlatformAdmin);

  const access = useQuery({
    queryKey: ["is-platform-admin"],
    retry: false,
    queryFn: () => checkAdmin({ data: undefined as never }),
  });

  const isActive = (to: string) =>
    to === "/admin" ? pathname === "/admin" || pathname === "/admin/" : pathname.startsWith(to);

  if (access.isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <LoadingState rows={3} label="Verificando seu acesso" />
      </div>
    );
  }

  if (access.isError || !access.data?.admin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-xl font-semibold">Acesso negado</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Esta área é exclusiva da administração da plataforma.
        </p>
        <Button asChild className="mt-6">
          <Link to="/app">Voltar ao meu painel</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-20 border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <BrandMark />
            <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              Administração
            </span>
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <Button asChild variant="ghost" size="sm">
              <Link to="/app">Painel do cliente</Link>
            </Button>
          </div>
        </div>
        <nav
          aria-label="Navegação da administração"
          className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-2 pb-2 lg:hidden"
        >
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium",
                isActive(item.to)
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>

      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6">
        <aside className="hidden w-56 shrink-0 lg:block">
          <nav className="sticky top-24 space-y-1" aria-label="Seções da administração">
            {items.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive(item.to)
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <item.icon className="size-4" aria-hidden />
                {item.label}
              </Link>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 flex-1 pb-12">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
