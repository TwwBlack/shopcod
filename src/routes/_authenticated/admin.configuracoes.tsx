import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAdminOverview, savePlan, saveSetting, testCaktoConnection } from "@/lib/admin.functions";
import { getIntegrationReport } from "@/lib/integrations.functions";
import { formatBRL } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/configuracoes")({
  head: () => ({ meta: [
    { title: "Configurações — Administração Vendra" },
    { name: "description", content: "Gerencie planos, pagamentos e configurações da plataforma Vendra." },
    { property: "og:title", content: "Configurações — Administração Vendra" },
    { property: "og:description", content: "Gerencie planos, pagamentos e configurações da plataforma Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminSettings,
});

function AdminSettings() {
  const fetchOverview = useServerFn(getAdminOverview);
  const persistPlan = useServerFn(savePlan);
  const persistSetting = useServerFn(saveSetting);
  const runCaktoTest = useServerFn(testCaktoConnection);
  const fetchIntegrations = useServerFn(getIntegrationReport);
  const [notice, setNotice] = useState<string | null>(null);
  const [trialDays, setTrialDays] = useState("");
  const [testingCakto, setTestingCakto] = useState(false);

  const overview = useQuery({
    queryKey: ["admin-overview"],
    retry: false,
    queryFn: () => fetchOverview({ data: undefined as never }),
  });
  const integrations = useQuery({ queryKey: ["admin-integrations"], queryFn: () => fetchIntegrations({ data: undefined as never }) });

  if (overview.isLoading) return <LoadingState rows={3} />;
  if (overview.isError || !overview.data)
    return <ErrorState title="Não conseguimos carregar as configurações." />;

  const data = overview.data;

  return (
    <div>
      <PageHeader
        title="Configurações"
        description="Planos, links de pagamento e ajustes gerais da plataforma."
      />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Pagamentos (Cakto)</p>
          <p className="text-xs text-muted-foreground">
            Cole em cada plano o link de pagamento gerado no painel da Cakto (pay.cakto.com.br/...).
            Sem link, o plano aparece como pagamento não configurado.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={testingCakto}
          onClick={async () => {
            setTestingCakto(true);
            try {
              const result = await runCaktoTest({ data: undefined as never });
              setNotice(result.status === "connected" ? result.message : `Cakto: ${result.message}`);
            } finally {
              setTestingCakto(false);
            }
          }}
        >
          {testingCakto ? "Testando…" : "Testar conexão com a Cakto"}
        </Button>
      </div>

      <div className="mt-4 space-y-3">
        {data.plans.map((plan) => (
          <PlanCard
            key={plan.code}
            plan={plan}
            onSave={async (urls) => {
              await persistPlan({
                data: {
                  code: plan.code,
                  name: plan.name,
                  price_month_cents: plan.price_month_cents,
                  price_year_cents: plan.price_year_cents,
                  is_active: plan.is_active,
                  is_recommended: plan.is_recommended,
                  limits: (plan.limits ?? {}) as Record<string, number>,
                  ...urls,
                },
              });
              setNotice("Plano salvo.");
            }}
          />
        ))}
      </div>

      <div className="mt-6 rounded-xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold">Sistema</h2>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="space-y-2">
            <label htmlFor="trial" className="text-sm font-medium">
              Duração do teste (dias)
            </label>
            <Input
              id="trial"
              className="w-32"
              inputMode="numeric"
              value={
                trialDays ||
                String(
                  (data.settings.find((item) => item.key === "trial")?.value as { days?: number })
                    ?.days ?? 7,
                )
              }
              onChange={(event) => setTrialDays(event.target.value)}
            />
          </div>
          <Button
            variant="outline"
            onClick={async () => {
              await persistSetting({ data: { key: "trial", value: { days: Number(trialDays) || 7 } } });
              setNotice("Configuração salva.");
            }}
          >
            Salvar
          </Button>
        </div>
        <ul className="mt-4 space-y-1 text-xs text-muted-foreground">
          {data.settings.map((setting) => (
            <li key={setting.key}>
              <code>{setting.key}</code>: {JSON.stringify(setting.value)}
            </li>
          ))}
        </ul>
      </div>

      <section className="mt-6 rounded-xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold">Diagnóstico das integrações</h2>
        <ul className="mt-3 space-y-2">
          {(integrations.data ?? []).map((item) => (
            <li key={item.key} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-2 last:border-0">
              <div><p className="text-sm font-medium">{item.name}</p><p className="text-xs text-muted-foreground">{item.docs}</p></div>
              <span className="text-xs text-muted-foreground">{item.configured ? "Configurada" : "Pendente"} · {item.vars.filter((variable) => variable.present).length}/{item.vars.length} variáveis</span>
            </li>
          ))}
        </ul>
      </section>

      {notice ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">
          {notice}
        </p>
      ) : null}
    </div>
  );
}

type AdminPlan = {
  code: string;
  name: string;
  price_month_cents: number;
  price_year_cents: number;
  is_active: boolean;
  is_recommended: boolean;
  limits: unknown;
  cakto_checkout_url_monthly: string | null;
  cakto_checkout_url_yearly: string | null;
};

type PlanUrls = {
  cakto_checkout_url_monthly: string;
  cakto_checkout_url_yearly: string;
};

function PlanCard({ plan, onSave }: { plan: AdminPlan; onSave: (urls: PlanUrls) => Promise<void> }) {
  const [monthlyUrl, setMonthlyUrl] = useState(plan.cakto_checkout_url_monthly ?? "");
  const [yearlyUrl, setYearlyUrl] = useState(plan.cakto_checkout_url_yearly ?? "");
  const [saving, setSaving] = useState(false);

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">
          {plan.name} <span className="text-muted-foreground">({plan.code})</span>
        </p>
        <p className="text-sm text-muted-foreground">
          {formatBRL(plan.price_month_cents)}/mês · {formatBRL(plan.price_year_cents)}/ano
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {Object.entries((plan.limits ?? {}) as Record<string, number>).map(([key, value]) => (
          <span
            key={key}
            className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground"
          >
            {key}: {value}
          </span>
        ))}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="text-xs text-muted-foreground">
          Link de pagamento mensal (Cakto)
          <Input
            className="mt-1"
            placeholder="https://pay.cakto.com.br/..."
            value={monthlyUrl}
            onChange={(event) => setMonthlyUrl(event.target.value)}
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Link de pagamento anual (Cakto)
          <Input
            className="mt-1"
            placeholder="https://pay.cakto.com.br/..."
            value={yearlyUrl}
            onChange={(event) => setYearlyUrl(event.target.value)}
          />
        </label>
      </div>
      <Button
        className="mt-3"
        size="sm"
        variant="outline"
        disabled={saving}
        onClick={async () => {
          setSaving(true);
          try {
            await onSave({
              cakto_checkout_url_monthly: monthlyUrl.trim(),
              cakto_checkout_url_yearly: yearlyUrl.trim(),
            });
          } finally {
            setSaving(false);
          }
        }}
      >
        {saving ? "Salvando…" : "Salvar plano"}
      </Button>
    </div>
  );
}
