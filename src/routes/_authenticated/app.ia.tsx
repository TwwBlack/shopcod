import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { DailyBars, num, Stat, UsageRing } from "@/components/app/ai-usage";
import { LoadingState, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/hooks/use-workspace";
import { getMyAiUsage, saveLimitMessage } from "@/lib/ai-usage.functions";

export const Route = createFileRoute("/_authenticated/app/ia")({ component: Page });

function Page() {
  const workspace = useWorkspace();
  const organizationId = workspace.data?.organization?.id as string | undefined;
  const load = useServerFn(getMyAiUsage);
  const save = useServerFn(saveLimitMessage);
  const [draft, setDraft] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["ai-usage", organizationId],
    enabled: Boolean(organizationId),
    refetchInterval: 30_000,
    queryFn: () => load({ data: { organizationId: organizationId! } }),
  });
  const m = useMutation({
    mutationFn: (message: string) => save({ data: { organizationId: organizationId!, message } }),
    onSuccess: () => toast.success("Mensagem salva"),
    onError: (e) => toast.error(e.message),
  });
  if (q.isError) return <p className="text-destructive">{q.error.message}</p>;
  if (!q.data) return <LoadingState rows={4} label="Carregando seu consumo" />;
  const { used, limit, days, plan, resetsAt, message } = q.data;
  const reset = new Date(resetsAt).toLocaleDateString("pt-BR", { timeZone: "UTC" });
  return (
    <div className="space-y-5">
      <PageHeader title="Mensagens de IA" description={`Plano ${plan ?? "sem plano"}. A cota renova em ${reset}.`} />
      {used >= limit && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive p-4">
          <p>A IA está pausada. Faça upgrade ou aguarde a renovação em {reset}.</p>
          <Button asChild><Link to="/app/assinatura">Fazer upgrade</Link></Button>
        </div>
      )}
      <UsageRing used={used} limit={limit} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Cota do mês" value={num(limit)} />
        <Stat label="Usadas" value={num(used)} />
        <Stat label="Média por dia" value={num(Math.round(used / days.length))} />
      </div>
      <DailyBars days={days} />
      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="font-semibold">Aviso enviado quando as mensagens acabam</h2>
        <p className="mb-3 text-sm text-muted-foreground">Seu cliente recebe este texto no WhatsApp, no máximo uma vez a cada 12 horas.</p>
        <Textarea rows={3} maxLength={1000} value={draft ?? message} onChange={(e) => setDraft(e.target.value)} />
        <Button className="mt-3" disabled={m.isPending || (draft ?? message).trim().length < 5}
          onClick={() => m.mutate(draft ?? message)}>Salvar mensagem</Button>
      </section>
    </div>
  );
}
