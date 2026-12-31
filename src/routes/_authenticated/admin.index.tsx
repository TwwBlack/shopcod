import { METRIC_COLORS, tooltipStyle } from "@/lib/chart-colors";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AdminAiSummary } from "@/components/app/ai-summary";
import { ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { getAdminMetrics } from "@/lib/admin-panel.functions";
import { formatBRL } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [
    { title: "Visão geral — Administração Vendra" },
    { name: "description", content: "Acompanhe contas, testes e assinaturas da plataforma Vendra." },
    { property: "og:title", content: "Visão geral — Administração Vendra" },
    { property: "og:description", content: "Acompanhe contas, testes e assinaturas da plataforma Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminOverview,
});

function Card({ label, value, hint }: { label: string; value: string; hint?: string | undefined }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-foreground">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function AdminOverview() {
  const fetchMetrics = useServerFn(getAdminMetrics);
  const metrics = useQuery({
    queryKey: ["admin-metrics"],
    retry: false,
    queryFn: () => fetchMetrics({ data: undefined as never }),
  });

  if (metrics.isLoading) return <LoadingState rows={4} label="Carregando indicadores" />;
  if (metrics.isError || !metrics.data)
    return (
      <ErrorState
        title="Não conseguimos carregar os indicadores."
        onRetry={() => void metrics.refetch()}
      />
    );

  const { totals, series, byPlan } = metrics.data;
  const hasSignups = series.some((point) => point.novos > 0);

  return (
    <div>
      <PageHeader
        title="Visão geral"
        description="Números reais das contas, testes e assinaturas da plataforma."
      />

      <AdminAiSummary />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card label="Total de usuários" value={String(totals.users)} />
        <Card label="Usuários no teste grátis" value={String(totals.trialing)} />
        <Card label="Testes expirados" value={String(totals.expired)} />
        <Card label="Assinantes ativos" value={String(totals.active)} />
        <Card label="Usuários bloqueados" value={String(totals.blocked)} />
        <Card label="Assinaturas canceladas" value={String(totals.canceled)} />
        <Card
          label="Receita recorrente mensal"
          value={totals.active ? formatBRL(totals.mrrCents) : "Sem dados disponíveis"}
          hint={totals.active ? "Soma dos planos com assinatura ativa" : undefined}
        />
        <Card
          label="Conversão de teste para pagamento"
          value={totals.users ? `${totals.conversion}%` : "Sem dados disponíveis"}
        />
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Novos usuários (30 dias)</h2>
          {hasSignups ? (
            <div className="mt-4 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" tickFormatter={(value: string) => value.slice(8)} fontSize={11} />
                  <YAxis allowDecimals={false} fontSize={11} width={24} />
                  <Tooltip {...tooltipStyle} />
                  <Line type="monotone" dataKey="novos" name="Novos cadastros" stroke={METRIC_COLORS.signups} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">Sem dados disponíveis</p>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Distribuição por plano</h2>
          {byPlan.length ? (
            <div className="mt-4 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byPlan}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis allowDecimals={false} fontSize={11} width={24} />
                  <Tooltip {...tooltipStyle} />
                  <Bar dataKey="total" name="Assinaturas ativas" fill={METRIC_COLORS.plans} radius={4} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">Sem dados disponíveis</p>
          )}
        </div>
      </section>

      {totals.webhookErrors > 0 ? (
        <p className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          {totals.webhookErrors} eventos de pagamento falharam ao ser processados. Confira a aba
          Webhooks.
        </p>
      ) : null}
    </div>
  );
}
