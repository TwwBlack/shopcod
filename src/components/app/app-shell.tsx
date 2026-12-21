import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  BarChart3,
  Bot,
  CreditCard,
  LifeBuoy,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  Package,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  Workflow,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

import { isPlatformAdmin } from "@/lib/admin.functions";

import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationBell } from "@/components/app/notification-bell";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard };

const navItems: NavItem[] = [
  { to: "/app", label: "Início", icon: LayoutDashboard },
  { to: "/app/conversas", label: "Conversas", icon: MessageSquare },
  { to: "/app/leads", label: "Leads", icon: Users },
  { to: "/app/produtos", label: "Produtos", icon: Package },
  { to: "/app/vendedor", label: "Vendedor IA", icon: Bot },
  { to: "/app/automacoes", label: "Automações", icon: Workflow },
  { to: "/app/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/app/assinatura", label: "Assinatura", icon: CreditCard },
  { to: "/app/perfil", label: "Meu perfil", icon: UserRound },
  { to: "/app/suporte", label: "Ajuda e sugestões", icon: LifeBuoy },
  { to: "/app/configuracoes", label: "Configurações", icon: Settings },
];

const mobileItems: NavItem[] = [navItems[0], navItems[1], navItems[4], navItems[8]];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const checkAdmin = useServerFn(isPlatformAdmin);
  const adminAccess = useQuery({
    queryKey: ["is-platform-admin"],
    retry: false,
    staleTime: 5 * 60 * 1000,
    queryFn: () => checkAdmin({ data: undefined as never }),
  });
  const isAdmin = Boolean(adminAccess.data?.admin);
  const [signingOut, setSigningOut] = useState(false);
  const extraItems: NavItem[] = isAdmin
    ? [{ to: "/admin", label: "Administração", icon: ShieldCheck }]
    : [];

  const isActive = (to: string) => (to === "/app" ? pathname === "/app" : pathname.startsWith(to));

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      await supabase.auth.signOut();
      navigate({ to: "/entrar", replace: true });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-border bg-card px-3 py-4 lg:flex">
        <Link to="/app" className="px-2 py-1">
          <BrandMark />
        </Link>
        <nav className="mt-6 flex-1 space-y-1" aria-label="Navegação principal">
          {navItems.map((item) => (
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
          {extraItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <item.icon className="size-4" aria-hidden />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <NotificationBell />
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void signOut()}
            loading={signingOut}
            loadingText="Saindo…"
          >
            <LogOut className="size-4" aria-hidden />
            Sair
          </Button>
        </div>
      </aside>

      <div className="lg:pl-60">
        <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3 lg:hidden">
          <Link to="/app">
            <BrandMark />
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <NotificationBell />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Mais opções">
                  <MoreHorizontal className="size-5" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {navItems.slice(4).map((item) => (
                  <DropdownMenuItem key={item.to} asChild>
                    <Link to={item.to}>{item.label}</Link>
                  </DropdownMenuItem>
                ))}
                {extraItems.map((item) => (
                  <DropdownMenuItem key={item.to} asChild>
                    <Link to={item.to}>{item.label}</Link>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuItem onSelect={() => void signOut()}>Sair</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="px-4 pb-24 pt-6 lg:px-8 lg:pb-12">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>

      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-border bg-card lg:hidden"
      >
        {mobileItems.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className={cn(
              "flex flex-col items-center gap-1 py-2 text-[11px] font-medium",
              isActive(item.to) ? "text-primary" : "text-muted-foreground",
            )}
          >
            <item.icon className="size-5" aria-hidden />
            {item.label}
          </Link>
        ))}
        <DropdownMenu>
          <DropdownMenuTrigger className="flex flex-col items-center gap-1 py-2 text-[11px] font-medium text-muted-foreground">
            <MoreHorizontal className="size-5" aria-hidden />
            Mais
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top">
            {navItems.slice(4).map((item) => (
              <DropdownMenuItem key={item.to} asChild>
                <Link to={item.to}>{item.label}</Link>
              </DropdownMenuItem>
            ))}
            {extraItems.map((item) => (
              <DropdownMenuItem key={item.to} asChild>
                <Link to={item.to}>{item.label}</Link>
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem onSelect={() => void signOut()}>Sair</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>
    </div>
  );
}
