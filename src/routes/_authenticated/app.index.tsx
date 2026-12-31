import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Circle } from "lucide-react";

import { ClientAiSummary } from "@/components/app/ai-summary";
import { AccessBanner } from "@/components/app/access-gate";
import { PageHeader } from "@/components/app/states";
import { IntegrationStatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useWorkspace } from "@/hooks/use-workspace";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/app/")({
  head: () => ({ meta: [
    { title: "Painel da empresa — Vendra" },
    { name: "description", content: "Acompanhe o atendimento, os clientes e a situação da sua empresa na Vendra." },
    { property: "og:title", content: "Painel da empresa — Vendra" },
    { property: "og:description", content: "Acompanhe o atendimento, os clientes e a situação da sua empresa na Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: DashboardPage,
});

function MetricCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-foreground">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function DashboardPage() {
  const { data } = useWorkspace();
  if (!data?.organization) return null;

  const { checklist, activation, counts, whatsapp, subscription } = data;
  const nextAction = !counts.products
    ? { label: "Adicionar primeiro produto", to: "/app/produtos" }
    : !checklist.find((item) => item.key === "teste")?.done
      ? { label: "Testar vendedor", to: "/app/conversas" }
      : whatsapp?.status !== "connected"
        ? { label: "Conectar WhatsApp", to: "/app/configuracoes" }
        : { label: "Ver conversas", to: "/app/conversas" };

  const trialEnd = subscription?.trial_ends_at ? formatDate(subscription.trial_ends_at) : null;

  return (
    <div>
      <PageHeader
        title={`Olá, ${data.organization.name}`}
        description="Este é o resumo do que seu vendedor está fazendo."
        action={
          <Button asChild>
            <Link to={nextAction.to}>{nextAction.label}</Link>
          </Button>
        }
      />

      {data.access ? <AccessBanner access={data.access} /> : null}
      {data.access?.state === "trialing" && trialEnd ? (
        <p className="mb-6 -mt-4 text-xs text-muted-foreground">Teste válido até {trialEnd}.</p>
      ) : null}

      <ClientAiSummary organizationId={data.organization.id} />

      <section className="mb-8 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Seu vendedor está {activation}% pronto.</h2>
            <p className="text-sm text-muted-foreground">
              {activation === 100
                ? "Seu vendedor está pronto para trabalhar."
                : "Complete os passos abaixo para começar a atender."}
            </p>
          </div>
          <IntegrationStatusBadge status={whatsapp?.status ?? "not_configured"} />
        </div>
        <Progress value={activation} className="mt-4 h-2" />
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {checklist.map((item) => (
            <li key={item.key} className="flex items-center gap-2 text-sm">
              {item.done ? (
                <CheckCircle2 className="size-4 text-success" aria-hidden />
              ) : (
                <Circle className="size-4 text-muted-foreground" aria-hidden />
              )}
              <span className={item.done ? "text-foreground" : "text-muted-foreground"}>{item.label}</span>
              <span className="sr-only">{item.done ? "concluído" : "pendente"}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Conversas" value={String(counts.conversations)} hint="Inclui simulações" />
        <MetricCard label="Atendimentos reais" value={String(counts.realConversations)} />
        <MetricCard label="Leads" value={String(counts.leads)} />
        <MetricCard label="Produtos ativos" value={String(counts.products)} />
      </section>

      <p className="mt-6 text-xs text-muted-foreground">
        Os números acima vêm dos seus próprios dados. Enquanto o WhatsApp não estiver conectado, só
        aparecem aqui as conversas de simulação.
      </p>
    </div>
  );
}
