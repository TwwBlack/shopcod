import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { DailyBars, num, Stat, tone } from "@/components/app/ai-usage";
import { LoadingState, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAdminAiUsage, savePlanAiLimit } from "@/lib/ai-usage.functions";

export const Route = createFileRoute("/_authenticated/admin/ia")({ component: Page });

type Plan = { code: string; name: string; monthly: number; yearly: number };

function PlanForm({ plan }: { plan: Plan }) {
  const save = useServerFn(savePlanAiLimit);
  const client = useQueryClient();
  const [monthly, setMonthly] = useState(String(plan.monthly));
  const [yearly, setYearly] = useState(String(plan.yearly));
  const m = useMutation({
    mutationFn: () => save({ data: { code: plan.code, monthly: Number(monthly), yearly: Number(yearly) } }),
    onSuccess: () => { toast.success("Plano salvo"); client.invalidateQueries({ queryKey: ["admin-ai"] }); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form className="space-y-3 rounded-xl border border-border bg-card p-4"
      onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
      <h3 className="font-semibold">{plan.name}</h3>
      <label className="block text-sm">Assinatura mensal (mensagens por mês)
        <Input type="number" min={0} required value={monthly} onChange={(e) => setMonthly(e.target.value)} />
      </label>
      <label className="block text-sm">Assinatura anual (mensagens por mês)
        <Input type="number" min={0} required value={yearly} onChange={(e) => setYearly(e.target.value)} />
      </label>
      <Button type="submit" disabled={m.isPending}>Salvar plano</Button>
    </form>
  );
}

function Page() {
  const load = useServerFn(getAdminAiUsage);
  const [search, setSearch] = useState("");
  const q = useQuery({ queryKey: ["admin-ai"], queryFn: () => load({ data: undefined as never }), refetchInterval: 60_000 });
  if (q.isError) return <p className="text-destructive">{q.error.message}</p>;
  if (!q.data) return <LoadingState rows={4} label="Carregando o consumo" />;
  const { clients, total, days, plans } = q.data;
  return (
    <div className="space-y-5">
      <PageHeader title="Consumo de IA" description="Todo o site e cada cliente, no mês atual." />
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Mensagens de IA no site" value={num(total)} />
        <Stat label="Clientes sem saldo" value={num(clients.filter((c) => c.used >= c.limit).length)} />
        <Stat label="Saldo somado dos clientes" value={num(clients.reduce((s, c) => s + Math.max(0, c.limit - c.used), 0))} />
      </div>
      <DailyBars days={days} />
      <h2 className="font-semibold">Limites de cada plano</h2>
      <div className="grid gap-3 md:grid-cols-3">{plans.map((p) => <PlanForm key={p.code} plan={p} />)}</div>
      <h2 className="font-semibold">Clientes</h2>
      <Input placeholder="Buscar cliente" value={search} onChange={(e) => setSearch(e.target.value)} />
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {clients.filter((c) => c.name.toLowerCase().includes(search.toLowerCase())).map((c) => (
          <li key={c.id} className="p-4">
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <span className="font-medium">{c.name} <span className="text-muted-foreground">({c.plan ?? "sem plano"})</span></span>
              <span className={`tabular-nums ${tone(c.used, c.limit)}`}>
                {num(c.used)} de {num(c.limit)}, restam {num(Math.max(0, c.limit - c.used))}
              </span>
            </div>
            <progress className="mt-2 h-2 w-full accent-primary" max={c.limit || 1} value={c.limit ? Math.min(c.used, c.limit) : 1} />
          </li>
        ))}
      </ul>
    </div>
  );
}
