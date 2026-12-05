import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { EmptyState, LoadingState, PageHeader } from "@/components/app/states";
import { IntegrationStatusBadge } from "@/components/app/status-badge";
import { useWorkspace } from "@/hooks/use-workspace";
import { getWhatsappStatus } from "@/lib/whatsapp.functions";

export const Route = createFileRoute("/_authenticated/app/automacoes")({
  head: () => ({ meta: [
    { title: "Automações — Vendra" },
    { name: "description", content: "Gerencie as mensagens e acompanhamentos automáticos da sua empresa." },
    { property: "og:title", content: "Automações — Vendra" },
    { property: "og:description", content: "Gerencie as mensagens e acompanhamentos automáticos da sua empresa." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AutomationsPage,
});

const triggers = [
  { title: "Cliente parou de responder", detail: "Retomar a conversa depois de um tempo definido." },
  { title: "Cliente pediu preço", detail: "Enviar o link do produto conversado." },
  { title: "Cliente demonstrou interesse", detail: "Confirmar o próximo passo da compra." },
  { title: "Conversa abandonada", detail: "Uma única tentativa de retomada." },
];

function AutomationsPage() {
  const { data: workspace } = useWorkspace();
  const organizationId = workspace?.organization?.id;
  const fetchWhatsapp = useServerFn(getWhatsappStatus);

  const whatsapp = useQuery({
    queryKey: ["whatsapp", organizationId],
    enabled: Boolean(organizationId),
    queryFn: () => fetchWhatsapp({ data: { organizationId: organizationId! } }),
  });

  return (
    <div>
      <PageHeader
        title="Automações"
        description="Retomadas de conversa e follow-up, sempre com consentimento do cliente."
      />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <div>
          <p className="text-sm font-medium">Envio automático de mensagens</p>
          <p className="text-sm text-muted-foreground">
            Depende do WhatsApp conectado. Enquanto isso, nada é enviado.
          </p>
        </div>
        <IntegrationStatusBadge status={whatsapp.data?.connection?.status ?? "not_configured"} />
      </div>

      {whatsapp.isLoading ? (
        <LoadingState rows={2} />
      ) : (
        <EmptyState
          title="Nenhuma automação ativa."
          description="Os gatilhos abaixo já estão previstos no sistema e ficam disponíveis assim que o WhatsApp estiver conectado. Nenhuma mensagem em massa ou fora das regras do WhatsApp será enviada."
        />
      )}

      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {triggers.map((trigger) => (
          <li key={trigger.title} className="rounded-xl border border-dashed border-border p-4">
            <p className="text-sm font-medium">{trigger.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{trigger.detail}</p>
            <p className="mt-2 text-xs uppercase tracking-wide text-muted-foreground">
              Disponível após conectar o WhatsApp
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
