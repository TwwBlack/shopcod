import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getAdminOverview, savePlan, saveSetting, testCaktoConnection } from "@/lib/admin.functions";
import { formatBRL, formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminPage,
});

function AdminPage() {
  const fetchOverview = useServerFn(getAdminOverview);
  const persistPlan = useServerFn(savePlan);
  const persistSetting = useServerFn(saveSetting);
  const runCaktoTest = useServerFn(testCaktoConnection);
  const [notice, setNotice] = useState<string | null>(null);
  const [trialDays, setTrialDays] = useState("");
  const [testingCakto, setTestingCakto] = useState(false);

  const overview = useQuery({
    queryKey: ["admin-overview"],
    retry: false,
    queryFn: () => fetchOverview({ data: undefined as never }),
  });

  if (overview.isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <LoadingState rows={3} />
      </div>
    );
  }

  if (overview.isError) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <ErrorState
          title="Área restrita."
          description="Sua conta não tem permissão de administrador da plataforma."
        />
        <div className="mt-4 text-center">
          <Button asChild variant="outline">
            <Link to="/app">Voltar ao painel</Link>
          </Button>
        </div>
      </div>
    );
  }

  const data = overview.data!;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <BrandMark />
        <Button asChild variant="ghost" size="sm">
          <Link to="/app">Voltar ao painel</Link>
        </Button>
      </div>

      <PageHeader title="Administração" description="Contas, planos, uso e eventos do sistema." />

      <Tabs defaultValue="contas">
        <TabsList>
          <TabsTrigger value="contas">Contas</TabsTrigger>
          <TabsTrigger value="planos">Planos</TabsTrigger>
          <TabsTrigger value="uso">Uso</TabsTrigger>
          <TabsTrigger value="eventos">Eventos</TabsTrigger>
          <TabsTrigger value="sistema">Sistema</TabsTrigger>
        </TabsList>

        <TabsContent value="contas" className="mt-4 rounded-xl border border-border bg-card p-4">
          <ul className="divide-y divide-border">
            {data.organizations.map((org) => {
              const sub = data.subscriptions.find((item) => item.organization_id === org.id);
              return (
                <li key={org.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                  <span className="font-medium">{org.name}</span>
                  <span className="text-muted-foreground">
                    {sub ? `${sub.plan_code} · ${sub.status}` : "sem assinatura"} ·{" "}
                    {formatDateTime(org.created_at)}
                  </span>
                </li>
              );
            })}
          </ul>
        </TabsContent>

        <TabsContent value="planos" className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Pagamentos (Cakto)</p>
              <p className="text-xs text-muted-foreground">
                Cole em cada plano o link de pagamento gerado no painel da Cakto
                (pay.cakto.com.br/...). Sem link, o plano aparece como pagamento não configurado.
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
                  setNotice(
                    result.status === "connected"
                      ? result.message
                      : `Cakto: ${result.message}`,
                  );
                } finally {
                  setTestingCakto(false);
                }
              }}
            >
              {testingCakto ? "Testando…" : "Testar conexão com a Cakto"}
            </Button>
          </div>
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
        </TabsContent>

        <TabsContent value="uso" className="mt-4 rounded-xl border border-border bg-card p-4">
          <ul className="space-y-2 text-sm">
            {Object.entries(data.usage).map(([metric, quantity]) => (
              <li key={metric} className="flex justify-between">
                <span>{metric}</span>
                <span className="text-muted-foreground">{quantity}</span>
              </li>
            ))}
            {!Object.keys(data.usage).length ? (
              <li className="text-muted-foreground">Nenhum uso registrado ainda.</li>
            ) : null}
          </ul>
        </TabsContent>

        <TabsContent value="eventos" className="mt-4 space-y-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <h2 className="text-sm font-semibold">Eventos de cobrança</h2>
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              {data.billingEvents.map((event) => (
                <li key={event.id}>
                  {formatDateTime(event.created_at)} · {event.event_type} · {event.status}
                </li>
              ))}
              {!data.billingEvents.length ? <li>Nenhum evento recebido.</li> : null}
            </ul>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <h2 className="text-sm font-semibold">Logs de integração</h2>
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              {data.logs.map((log) => (
                <li key={log.id}>
                  {formatDateTime(log.created_at)} · {log.integration} · {log.level} · {log.message}
                </li>
              ))}
              {!data.logs.length ? <li>Nenhum log registrado.</li> : null}
            </ul>
          </div>
        </TabsContent>

        <TabsContent value="sistema" className="mt-4 rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-end gap-3">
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
        </TabsContent>
      </Tabs>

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

function PlanCard({
  plan,
  onSave,
}: {
  plan: AdminPlan;
  onSave: (urls: PlanUrls) => Promise<void>;
}) {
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
