import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { listAdminSubscriptions } from "@/lib/admin-panel.functions";
import { formatDate } from "@/lib/format";
import { subscriptionStatusLabels } from "@/lib/subscription-state";

export const Route = createFileRoute("/_authenticated/admin/assinaturas")({
  head: () => ({ meta: [
    { title: "Assinaturas — Administração Vendra" },
    { name: "description", content: "Confira os planos, prazos e a situação das assinaturas das empresas na Vendra." },
    { property: "og:title", content: "Assinaturas — Administração Vendra" },
    { property: "og:description", content: "Confira os planos, prazos e a situação das assinaturas das empresas na Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminSubscriptions,
});

const filters = [
  { value: "", label: "Todas" },
  { value: "trial", label: "Em teste" },
  { value: "active", label: "Ativas" },
  { value: "payment_pending", label: "Pagamento pendente" },
  { value: "past_due", label: "Em atraso" },
  { value: "canceled", label: "Canceladas" },
  { value: "expired", label: "Expiradas" },
  { value: "suspended", label: "Suspensas" },
];

function AdminSubscriptions() {
  const fetchSubs = useServerFn(listAdminSubscriptions);
  const [status, setStatus] = useState("");

  const subs = useQuery({
    queryKey: ["admin-subscriptions", status],
    retry: false,
    refetchInterval: 30_000,
    queryFn: () => fetchSubs({ data: { status: status || undefined } }),
  });

  return (
    <div>
      <PageHeader
        title="Assinaturas"
        description="Situação de cada empresa: teste, pagamento, renovação e cancelamento."
      />

      <div className="mb-4 flex flex-wrap gap-1">
        {filters.map((item) => (
          <Button
            key={item.value}
            size="sm"
            variant={status === item.value ? "default" : "outline"}
            onClick={() => setStatus(item.value)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {subs.isLoading ? <LoadingState rows={4} /> : null}
      {subs.isError ? <ErrorState title="Não conseguimos carregar as assinaturas." /> : null}

      {subs.data ? (
        subs.data.length ? (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Empresa</th>
                  <th className="px-3 py-2">Plano</th>
                  <th className="px-3 py-2">Situação</th>
                  <th className="px-3 py-2">Teste até</th>
                  <th className="px-3 py-2">Período pago até</th>
                  <th className="px-3 py-2">Identificador na Cakto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {subs.data.map((sub) => (
                  <tr key={sub.organization_id}>
                    <td className="px-3 py-2 font-medium">{sub.organizationName}</td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {sub.plan_code}
                      {sub.billing_period ? ` · ${sub.billing_period === "year" ? "anual" : "mensal"}` : ""}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{subscriptionStatusLabels[sub.status]}</td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {sub.trial_ends_at ? formatDate(sub.trial_ends_at) : "—"}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {sub.current_period_end ? formatDate(sub.current_period_end) : "—"}
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {sub.provider_subscription_id ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            Nenhuma assinatura nesta situação.
          </p>
        )
      ) : null}
    </div>
  );
}
