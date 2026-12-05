import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/hooks/use-workspace";
import { cancelSubscription, getSubscription, startCheckout } from "@/lib/billing.functions";
import { formatBRL, formatDate } from "@/lib/format";
import { LIMIT_ORDER, limitLine } from "@/lib/plan-catalog";

export const Route = createFileRoute("/_authenticated/app/assinatura")({
  head: () => ({ meta: [
    { title: "Minha assinatura — Vendra" },
    { name: "description", content: "Confira seu plano, prazo de acesso e histórico de cobrança na Vendra." },
    { property: "og:title", content: "Minha assinatura — Vendra" },
    { property: "og:description", content: "Confira seu plano, prazo de acesso e histórico de cobrança na Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: SubscriptionPage,
});

const statusLabels: Record<string, string> = {
  trial: "Em teste",
  active: "Ativa",
  past_due: "Pagamento atrasado",
  canceled: "Cancelada",
  expired: "Expirada",
  payment_pending: "Pagamento pendente",
  suspended: "Suspensa",
};

function SubscriptionPage() {
  const { data: workspace } = useWorkspace();
  const organizationId = workspace?.organization?.id;
  const queryClient = useQueryClient();

  const fetchSubscription = useServerFn(getSubscription);
  const checkout = useServerFn(startCheckout);
  const cancel = useServerFn(cancelSubscription);

  const [notice, setNotice] = useState<string | null>(null);
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");

  const billing = useQuery({
    queryKey: ["billing", organizationId],
    enabled: Boolean(organizationId),
    queryFn: () => fetchSubscription({ data: { organizationId: organizationId! } }),
  });

  const start = useMutation({
    mutationFn: (planCode: string) =>
      checkout({ data: { organizationId: organizationId!, planCode, period } }),
    onSuccess: (result) => {
      if (result.status === "ok") window.location.href = result.url;
      else setNotice(result.message);
    },
    onError: (error: Error) => setNotice(error.message),
  });

  if (billing.isLoading) return <LoadingState rows={3} />;
  if (billing.isError || !billing.data)
    return <ErrorState title="Não conseguimos carregar sua assinatura." onRetry={() => void billing.refetch()} />;

  const { subscription, plans, provider } = billing.data;

  return (
    <div>
      <PageHeader
        title="Assinatura"
        description="Seu plano, período de cobrança e situação atual."
      />

      <section className="mb-6 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">Plano atual</p>
            <p className="text-lg font-semibold">
              {(subscription?.plans as { name?: string } | null)?.name ?? "Sem plano"} ·{" "}
              {statusLabels[subscription?.status ?? ""] ?? "Indefinida"}
            </p>
            {subscription?.trial_ends_at && subscription.status === "trial" ? (
              <p className="text-sm text-muted-foreground">
                Teste até {formatDate(subscription.trial_ends_at)}
              </p>
            ) : null}
            {subscription?.current_period_end ? (
              <p className="text-sm text-muted-foreground">
                Próxima cobrança em {formatDate(subscription.current_period_end)}
              </p>
            ) : null}
          </div>
          {subscription && subscription.status !== "canceled" ? (
            <Button
              variant="outline"
              onClick={async () => {
                await cancel({ data: { organizationId: organizationId! } });
                setNotice("Assinatura cancelada. Você mantém acesso até o fim do período pago.");
                void queryClient.invalidateQueries({ queryKey: ["billing"] });
              }}
            >
              Cancelar assinatura
            </Button>
          ) : null}
        </div>
      </section>

      {!provider.configured ? (
        <div className="mb-6 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <p className="font-medium text-foreground">Pagamento ainda não configurado</p>
          <p className="mt-1 text-muted-foreground">
            A Cakto ainda não recebeu as credenciais desta instalação, então nenhuma cobrança pode ser
            feita. Falta configurar: {provider.missing.join(", ")}.
          </p>
        </div>
      ) : null}

      <div className="mb-4 inline-flex rounded-lg border border-border p-1">
        {(["monthly", "yearly"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setPeriod(value)}
            aria-pressed={period === value}
            className={`rounded-md px-3 py-1.5 text-sm ${
              period === value ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            {value === "monthly" ? "Mensal" : "Anual"}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => (
          <div
            key={plan.code}
            className={`rounded-xl border p-5 ${
              plan.is_recommended ? "border-primary bg-primary/5" : "border-border bg-card"
            }`}
          >
            {plan.is_recommended ? (
              <span className="mb-2 inline-block rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
                Mais escolhido
              </span>
            ) : null}
            <h2 className="text-base font-semibold">{plan.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatBRL(period === "monthly" ? plan.price_month_cents : plan.price_year_cents)}
              <span className="text-sm font-normal text-muted-foreground">
                {period === "monthly" ? "/mês" : "/ano"}
              </span>
            </p>
            <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
              {(plan.features as string[]).map((feature) => (
                <li key={feature}>· {feature}</li>
              ))}
            </ul>
            <ul className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
              {LIMIT_ORDER.filter(
                (key) => (plan.limits as Record<string, number> | null)?.[key] !== undefined,
              ).map((key) => (
                <li key={key}>
                  {limitLine(key, Number((plan.limits as Record<string, number>)[key]))}
                </li>
              ))}
            </ul>
            <Button
              className="mt-4 w-full"
              variant={plan.is_recommended ? "default" : "outline"}
              onClick={() => start.mutate(plan.code)}
              disabled={start.isPending}
            >
              {subscription?.plan_code === plan.code && subscription.status === "active"
                ? "Plano atual"
                : "Assinar"}
            </Button>
          </div>
        ))}
      </div>

      {notice ? (
        <p role="status" className="mt-4 rounded-lg border border-border bg-card p-3 text-sm">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
