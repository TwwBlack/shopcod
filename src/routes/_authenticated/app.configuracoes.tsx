import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { LoadingState, PageHeader } from "@/components/app/states";
import { IntegrationStatusBadge } from "@/components/app/status-badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useWorkspace } from "@/hooks/use-workspace";
import { getIntegrationReport } from "@/lib/integrations.functions";
import { checkWhatsappConnection, getWhatsappStatus } from "@/lib/whatsapp.functions";
import { saveBusinessProfile } from "@/lib/workspace.functions";

export const Route = createFileRoute("/_authenticated/app/configuracoes")({
  component: SettingsPage,
});

function SettingsPage() {
  const { data: workspace } = useWorkspace();
  const organizationId = workspace?.organization?.id;
  const queryClient = useQueryClient();

  const fetchWhatsapp = useServerFn(getWhatsappStatus);
  const checkWhatsapp = useServerFn(checkWhatsappConnection);
  const fetchIntegrations = useServerFn(getIntegrationReport);
  const persistBusiness = useServerFn(saveBusinessProfile);

  const [name, setName] = useState(workspace?.organization?.name ?? "");
  const [notice, setNotice] = useState<string | null>(null);

  const whatsapp = useQuery({
    queryKey: ["whatsapp", organizationId],
    enabled: Boolean(organizationId),
    queryFn: () => fetchWhatsapp({ data: { organizationId: organizationId! } }),
  });

  const integrations = useQuery({
    queryKey: ["integrations"],
    queryFn: () => fetchIntegrations({ data: undefined as never }),
  });

  const check = useMutation({
    mutationFn: () => checkWhatsapp({ data: { organizationId: organizationId! } }),
    onSuccess: (result) => {
      setNotice(result.message);
      void queryClient.invalidateQueries({ queryKey: ["whatsapp"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace"] });
    },
  });

  return (
    <div>
      <PageHeader title="Configurações" description="Empresa, aparência e integrações." />

      <section className="mb-6 rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Empresa</h2>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="w-full max-w-sm space-y-2">
            <Label htmlFor="orgName">Nome da empresa</Label>
            <Input id="orgName" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <Button
            variant="outline"
            onClick={async () => {
              await persistBusiness({ data: { organizationId: organizationId!, name } });
              setNotice("Alterações salvas.");
              void queryClient.invalidateQueries({ queryKey: ["workspace"] });
            }}
          >
            Salvar alterações
          </Button>
        </div>
      </section>

      <section className="mb-6 rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Aparência</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Escolha entre claro, escuro ou seguir o sistema.
        </p>
        <div className="mt-3">
          <ThemeToggle />
        </div>
      </section>

      <section className="mb-6 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">WhatsApp</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {whatsapp.data?.credentials.configured
                ? "Credenciais presentes nesta instalação."
                : "Seu WhatsApp ainda não está conectado."}
            </p>
          </div>
          <IntegrationStatusBadge status={whatsapp.data?.connection?.status ?? "not_configured"} />
        </div>

        {!whatsapp.data?.credentials.configured ? (
          <div className="mt-3 rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">O que falta</p>
            <p className="mt-1">
              Para receber mensagens reais é preciso uma conta na API oficial do WhatsApp Business e
              estas credenciais no servidor: {whatsapp.data?.credentials.missing.join(", ")}.
            </p>
            <p className="mt-2">
              O endereço de webhook já está pronto: <code>{whatsapp.data?.webhookPath}</code>
            </p>
          </div>
        ) : null}

        <Button
          className="mt-4"
          variant="outline"
          onClick={() => check.mutate()}
          disabled={check.isPending}
        >
          {check.isPending ? "Verificando…" : "Verificar conexão"}
        </Button>
        {whatsapp.data?.connection?.last_error ? (
          <p className="mt-2 text-sm text-destructive">{whatsapp.data.connection.last_error}</p>
        ) : null}
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Integrações</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Situação real de cada serviço externo. Nada aparece como conectado sem credencial válida.
        </p>
        {integrations.isLoading ? (
          <div className="mt-4">
            <LoadingState rows={2} />
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {(integrations.data ?? []).map((item) => (
              <li key={item.key} className="rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{item.name}</p>
                  <IntegrationStatusBadge
                    status={item.configured ? "connected" : "awaiting_credentials"}
                  />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{item.purpose}</p>
                <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                  {item.vars.map((variable) => (
                    <li key={variable.name}>
                      <code>{variable.name}</code>
                      {variable.optional ? " (opcional)" : ""} —{" "}
                      {variable.present ? "configurada" : "não configurada"}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">{item.docs}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {notice ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
