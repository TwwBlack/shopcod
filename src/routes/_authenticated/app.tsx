import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";

import { AccessBlocked } from "@/components/app/access-gate";
import { AppShell } from "@/components/app/app-shell";
import { ErrorState, LoadingState } from "@/components/app/states";
import { useWorkspace } from "@/hooks/use-workspace";

export const Route = createFileRoute("/_authenticated/app")({
  component: AppLayout,
});

/** Pages that stay reachable when access is restricted, so the customer can pay or get help. */
const ALWAYS_ALLOWED = ["/app/assinatura", "/app/configuracoes", "/app/suporte"];

function AppLayout() {
  const { data, isLoading, isError, refetch } = useWorkspace();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  const needsOnboarding = Boolean(data && !data.organization);
  const access = data && "access" in data ? data.access : null;
  const restricted =
    Boolean(access && !access.allowed) && !ALWAYS_ALLOWED.some((path) => pathname.startsWith(path));

  useEffect(() => {
    if (needsOnboarding && pathname !== "/onboarding") {
      navigate({ to: "/onboarding", replace: true });
    }
  }, [needsOnboarding, navigate, pathname]);

  return (
    <AppShell>
      {isLoading ? (
        <LoadingState rows={4} label="Carregando seu painel" />
      ) : isError ? (
        <ErrorState
          title="Não conseguimos carregar seu painel."
          description="Verifique sua conexão e tente novamente."
          onRetry={() => void refetch()}
        />
      ) : needsOnboarding ? (
        <LoadingState rows={2} label="Redirecionando para a configuração" />
      ) : restricted && access ? (
        <AccessBlocked access={access} />
      ) : (
        <Outlet />
      )}
    </AppShell>
  );
}
