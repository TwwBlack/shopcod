import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { DailyBars, num, Stat, UsageRing } from "@/components/app/ai-usage";
import { Button } from "@/components/ui/button";
import { getAdminAiUsage, getMyAiUsage } from "@/lib/ai-usage.functions";

/** Resumo de IA no painel inicial do cliente. */
export function ClientAiSummary({ organizationId }: { organizationId: string }) {
  const load = useServerFn(getMyAiUsage);
  const q = useQuery({
    queryKey: ["ai-usage", organizationId],
    refetchInterval: 30_000,
    queryFn: () => load({ data: { organizationId } }),
  });
  if (q.isError) return <p className="mb-8 text-sm text-destructive">{q.error.message}</p>;
  if (!q.data) return <div className="mb-8 h-64 animate-pulse rounded-xl bg-muted" />;
  const { used, limit, days, plan, resetsAt } = q.data;
  const reset = new Date(resetsAt).toLocaleDateString("pt-BR", { timeZone: "UTC" });
  const warning = used >= limit
    ? `Suas mensagens acabaram e a IA está pausada até ${reset} ou até o upgrade.`
    : used >= limit * 0.8 ? `Atenção: você já usou mais de 80% das mensagens. A cota renova em ${reset}.` : null;
  return (
    <div className="mb-8 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-700 motion-reduce:animate-none">
      {warning && (
        <div role="alert" className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${used >= limit ? "border-destructive" : "border-amber-500"}`}>
          <p>{warning}</p>
          <Button asChild><Link to="/app/assinatura">Fazer upgrade</Link></Button>
        </div>
      )}
      <section className="grid gap-4 rounded-xl border border-border bg-card p-5 md:grid-cols-[auto_1fr]">
        <UsageRing used={used} limit={limit} />
        <div className="grid content-center gap-3 sm:grid-cols-2">
          <Stat label="Plano" value={plan ?? "Sem plano"} />
          <Stat label="Cota do mês" value={num(limit)} />
          <Stat label="Usadas" value={num(used)} />
          <Stat label="Renova em" value={reset} />
          <Button asChild variant="outline" className="sm:col-span-2"><Link to="/app/ia">Ver detalhes e editar o aviso</Link></Button>
        </div>
      </section>
      <DailyBars days={days} />
    </div>
  );
}

/** Resumo de IA de todo o site na visão geral do admin. */
export function AdminAiSummary() {
  const load = useServerFn(getAdminAiUsage);
  const q = useQuery({ queryKey: ["admin-ai"], queryFn: () => load({ data: undefined as never }) });
  if (q.isError) return <p className="mb-6 text-sm text-destructive">{q.error.message}</p>;
  if (!q.data) return <div className="mb-6 h-48 animate-pulse rounded-xl bg-muted" />;
  const { clients, total, days } = q.data;
  const out = clients.filter((c) => c.used >= c.limit).length;
  const near = clients.filter((c) => c.used < c.limit && c.used >= c.limit * 0.8).length;
  return (
    <div className="mb-6 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-700 motion-reduce:animate-none">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Mensagens de IA no mês" value={num(total)} />
        <Stat label="Clientes acima de 80%" value={num(near)} />
        <Stat label="Clientes sem saldo" value={num(out)} />
      </div>
      <DailyBars days={days} />
      <Button asChild variant="outline"><Link to="/admin/ia">Ver cada cliente e mudar os limites</Link></Button>
    </div>
  );
}
