import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";

import { AppShell } from "@/components/app/app-shell";
import { ErrorState, LoadingState } from "@/components/app/states";
import { useWorkspace } from "@/hooks/use-workspace";

export const Route = createFileRoute("/_authenticated/app")({
  component: AppLayout,
});

function AppLayout() {
  const { data, isLoading, isError, refetch } = useWorkspace();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  const needsOnboarding = Boolean(data && !data.organization);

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
      ) : (
        <Outlet />
      )}
    </AppShell>
  );
}
