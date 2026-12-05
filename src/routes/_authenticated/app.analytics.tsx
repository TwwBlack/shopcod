import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { METRIC_COLORS, tooltipStyle } from "@/lib/chart-colors";

import { ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { useWorkspace } from "@/hooks/use-workspace";
import { getAnalytics } from "@/lib/analytics.functions";

export const Route = createFileRoute("/_authenticated/app/analytics")({
  head: () => ({ meta: [
    { title: "Resultados — Vendra" },
    { name: "description", content: "Acompanhe os resultados dos atendimentos e vendas da sua empresa na Vendra." },
    { property: "og:title", content: "Resultados — Vendra" },
    { property: "og:description", content: "Acompanhe os resultados dos atendimentos e vendas da sua empresa na Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AnalyticsPage,
});

const ranges = [
  { value: 1, label: "Hoje" },
  { value: 7, label: "7 dias" },
  { value: 30, label: "30 dias" },
  { value: 90, label: "90 dias" },
];

function AnalyticsPage() {
  const { data: workspace } = useWorkspace();
  const organizationId = workspace?.organization?.id;
  const fetchAnalytics = useServerFn(getAnalytics);
  const [days, setDays] = useState(30);

  const analytics = useQuery({
    queryKey: ["analytics", organizationId, days],
    enabled: Boolean(organizationId),
    queryFn: () => fetchAnalytics({ data: { organizationId: organizationId!, days } }),
  });

  return (
    <div>
      <PageHeader
        title="Analytics"
        description="O que seu vendedor produziu no período escolhido."
      />

      <div className="mb-5 inline-flex rounded-lg border border-border p-1">
        {ranges.map((range) => (
          <button
            key={range.value}
            type="button"
            onClick={() => setDays(range.value)}
            aria-pressed={days === range.value}
            className={`rounded-md px-3 py-1.5 text-sm ${
              days === range.value ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            {range.label}
          </button>
        ))}
      </div>

      {analytics.isLoading ? (
        <LoadingState rows={2} />
      ) : analytics.isError ? (
        <ErrorState
          title="Não conseguimos carregar seus números agora."
          onRetry={() => void analytics.refetch()}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Leads atendidos", value: analytics.data!.leadsAtendidos },
              { label: "Conversas", value: analytics.data!.conversas },
              { label: "Clientes", value: analytics.data!.clientes },
              { label: "Simulações", value: analytics.data!.simulacoes },
              ...(analytics.data!.advanced
                ? [
                    { label: "Leads quentes", value: analytics.data!.advanced.leadsQuentes },
                    {
                      label: "Atendimentos automatizados",
                      value: analytics.data!.advanced.automatizados,
                    },
                    { label: "Respostas da IA", value: analytics.data!.advanced.respostasIA },
                    {
                      label: "Taxa de conversão",
                      value: `${analytics.data!.advanced.taxaConversao}%`,
                    },
                  ]
                : []),
            ].map((metric) => (
              <div key={metric.label} className="rounded-xl border border-border bg-card p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {metric.label}
                </p>
                <p className="mt-2 text-2xl font-semibold">{metric.value}</p>
              </div>
            ))}
          </div>
          <section className="mt-6 rounded-xl border border-border bg-card p-4">
            <h2 className="text-sm font-semibold">Atividade real no período</h2>
            {analytics.data!.series.some((item) => item.leads || item.conversations || item.messages) ? (
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.data!.series}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} fontSize={11} />
                    <YAxis allowDecimals={false} fontSize={11} width={28} />
                    <Tooltip {...tooltipStyle} labelFormatter={(value) => `Dia ${String(value).split("-").reverse().join("/")}`} formatter={(value, name) => [String(value), String(name)]} />
                    <Legend wrapperStyle={{ fontSize: 12 }} iconType="square" />
                    <Bar dataKey="conversations" name="Conversas" fill={METRIC_COLORS.conversations} radius={3} />
                    <Bar dataKey="leads" name="Leads" fill={METRIC_COLORS.leads} radius={3} />
                    <Bar dataKey="messages" name="Mensagens" fill={METRIC_COLORS.messages} radius={3} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">Ainda não há dados reais para este período.</p>
            )}
          </section>
          {!analytics.data!.advanced ? (
            <div className="mt-6 rounded-xl border border-dashed border-border p-5">
              <p className="text-sm font-medium">
                Analytics avançado não está incluído no plano {analytics.data!.planName ?? "atual"}.
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                No plano Pro você também vê leads quentes, atendimentos automatizados, respostas da
                IA e taxa de conversão.
              </p>
              <Button asChild className="mt-3" size="sm">
                <Link to="/app/assinatura">Ver planos</Link>
              </Button>
            </div>
          ) : null}
          <p className="mt-6 text-xs text-muted-foreground">
            Todos os números vêm dos dados reais da sua conta. Nada aqui é estimado ou simulado —
            conversas de teste aparecem separadas.
          </p>
        </>
      )}
    </div>
  );
}
