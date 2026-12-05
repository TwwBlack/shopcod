import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listWebhookEvents } from "@/lib/admin-panel.functions";
import { formatDateTime } from "@/lib/format";
import { brand } from "@/config/brand";

export const Route = createFileRoute("/_authenticated/admin/webhooks")({
  head: () => ({ meta: [
    { title: "Eventos de pagamento — Administração Vendra" },
    { name: "description", content: "Confira as confirmações e ocorrências de pagamentos recebidas pela Vendra." },
    { property: "og:title", content: "Eventos de pagamento — Administração Vendra" },
    { property: "og:description", content: "Confira as confirmações e ocorrências de pagamentos recebidas pela Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminWebhooks,
});

const statuses = [
  { value: "", label: "Todos" },
  { value: "received", label: "Recebidos" },
  { value: "processed", label: "Processados" },
  { value: "failed", label: "Com erro" },
  { value: "ignored", label: "Ignorados" },
];

function AdminWebhooks() {
  const fetchEvents = useServerFn(listWebhookEvents);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");

  const events = useQuery({
    queryKey: ["admin-webhooks", status, term],
    retry: false,
    queryFn: () => fetchEvents({ data: { status: status || undefined, search: term || undefined } }),
  });

  return (
    <div>
      <PageHeader
        title="Webhooks"
        description="Eventos de pagamento e integrações recebidos pelo servidor, com o resultado de cada processamento."
      />

      <div className="mb-4 rounded-xl border border-border bg-card p-4 text-sm">
        <p className="font-medium">Endereço para configurar na Cakto</p>
        <code className="mt-1 block break-all text-xs text-muted-foreground">
          {brand.siteUrl}/api/public/webhooks/cakto
        </code>
      </div>

      <form
        className="mb-4 flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setTerm(search.trim());
        }}
      >
        <Input
          className="w-full max-w-xs"
          placeholder="Buscar por tipo de evento ou identificador"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Button type="submit" variant="outline" size="sm">
          Buscar
        </Button>
        <div className="flex flex-wrap gap-1">
          {statuses.map((item) => (
            <Button
              key={item.value}
              type="button"
              size="sm"
              variant={status === item.value ? "default" : "outline"}
              onClick={() => setStatus(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </form>

      {events.isLoading ? <LoadingState rows={4} /> : null}
      {events.isError ? <ErrorState title="Não conseguimos carregar os eventos." /> : null}

      {events.data ? (
        events.data.length ? (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Data</th>
                  <th className="px-3 py-2">Evento</th>
                  <th className="px-3 py-2">Cliente</th>
                  <th className="px-3 py-2">Plano</th>
                  <th className="px-3 py-2">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {events.data.map((event) => (
                  <tr key={event.id} className="align-top">
                    <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                      {formatDateTime(event.created_at)}
                    </td>
                    <td className="px-3 py-2">
                      <p className="font-medium">{event.event_type}</p>
                      {event.external_id ? (
                        <p className="text-xs text-muted-foreground">{event.external_id}</p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {event.organizationName ?? event.customer_email ?? "—"}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {event.plan_code ?? "—"}
                      {event.billing_period ? ` · ${event.billing_period}` : ""}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={
                          event.status === "failed"
                            ? "font-medium text-destructive"
                            : "text-muted-foreground"
                        }
                      >
                        {event.status}
                      </span>
                      {event.error ? (
                        <p className="mt-1 max-w-xs text-xs text-destructive">{event.error}</p>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            Nenhum evento recebido até agora.
          </p>
        )
      ) : null}
    </div>
  );
}
