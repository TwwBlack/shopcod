import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { NotificationPreferences } from "@/components/app/notification-preferences";
import { PageHeader } from "@/components/app/states";
import { IntegrationStatusBadge } from "@/components/app/status-badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useWorkspace } from "@/hooks/use-workspace";
import { checkWhatsappConnection, disconnectWhatsapp, getWhatsappStatus } from "@/lib/whatsapp.functions";
import { saveBusinessProfile } from "@/lib/workspace.functions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ShieldAlert } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/configuracoes")({
  head: () => ({ meta: [
    { title: "Configurações da empresa — Vendra" },
    { name: "description", content: "Gerencie os dados da sua empresa e a conexão com o WhatsApp na Vendra." },
    { property: "og:title", content: "Configurações da empresa — Vendra" },
    { property: "og:description", content: "Gerencie os dados da sua empresa e a conexão com o WhatsApp na Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { data: workspace } = useWorkspace();
  const organizationId = workspace?.organization?.id;
  const queryClient = useQueryClient();

  const fetchWhatsapp = useServerFn(getWhatsappStatus);
  const checkWhatsapp = useServerFn(checkWhatsappConnection);
  const disconnect = useServerFn(disconnectWhatsapp);
  const persistBusiness = useServerFn(saveBusinessProfile);

  const [name, setName] = useState(workspace?.organization?.name ?? "");
  const [notice, setNotice] = useState<string | null>(null);

  const whatsapp = useQuery({
    queryKey: ["whatsapp", organizationId],
    enabled: Boolean(organizationId),
    queryFn: () => fetchWhatsapp({ data: { organizationId: organizationId! } }),
    refetchInterval: 4000,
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

      <section id="notificacoes" className="mb-6 rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Notificações</h2>
        <p className="mt-1 mb-3 text-sm text-muted-foreground">Escolha o que você quer receber no sino do painel.</p>
        <NotificationPreferences scope="client" />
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
                : whatsapp.data?.provider === "evolution_api"
                  ? "Conecte seu WhatsApp pessoal ou comercial por QR Code."
                  : "Seu WhatsApp ainda não está conectado."}
            </p>
          </div>
          <IntegrationStatusBadge status={whatsapp.data?.connection?.status ?? "not_configured"} />
        </div>

        <Alert className="mt-4 border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-100">
          <ShieldAlert className="size-4" aria-hidden="true" />
          <AlertTitle>Atenção sobre a integração do WhatsApp</AlertTitle>
          <AlertDescription>
            <p>
              Esta integração utiliza atualmente uma API não oficial do WhatsApp. O envio de mensagens em massa,
              disparos para vários números desconhecidos, spam, automações excessivas ou outras práticas inadequadas
              podem resultar em restrições, bloqueio ou até banimento do número pelo WhatsApp.
            </p>
            <p className="mt-2">
              A Shopcod não se responsabiliza por bloqueios, restrições ou banimentos decorrentes do uso inadequado
              da ferramenta. Recomendamos usar a automação com responsabilidade e enviar mensagens,
              preferencialmente, para contatos que autorizaram o recebimento.
            </p>
            <p className="mt-2 font-medium">API Oficial em desenvolvimento</p>
            <p>A integração com a API oficial do WhatsApp está em desenvolvimento e estará disponível em breve.</p>
          </AlertDescription>
        </Alert>

        {!whatsapp.data?.credentials.configured ? (
          <div className="mt-3 rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">O que falta</p>
            <p className="mt-1">
              Para receber mensagens reais, a Evolution API precisa estar configurada no servidor com:
              {" "}{whatsapp.data?.credentials.missing.join(", ")}.
            </p>
            <p className="mt-2">
              O endereço de webhook do SaaS é: <code>{whatsapp.data?.webhookPath}</code>
            </p>
          </div>
        ) : null}

        <Button
          className="mt-4"
          variant="outline"
          onClick={() => check.mutate()}
          disabled={check.isPending}
        >
          {check.isPending ? "Preparando conexão…" : "Conectar WhatsApp"}
        </Button>
        {whatsapp.data?.connection?.status === "connecting" && check.data?.qrCode?.base64 ? (
          <div className="mt-4 max-w-xs rounded-lg border border-border bg-background p-4">
            <p className="text-sm font-medium">Escaneie o QR Code com seu WhatsApp</p>
            <img className="mt-3 aspect-square w-full" src={check.data.qrCode.base64} alt="QR Code para conectar o WhatsApp" />
          </div>
        ) : null}
        {whatsapp.data?.connection?.status === "connected" ? (
          <Button
            className="mt-4 ml-2"
            variant="outline"
            onClick={async () => {
              const result = await disconnect({ data: { organizationId: organizationId! } });
              setNotice(result.message);
              void queryClient.invalidateQueries({ queryKey: ["whatsapp"] });
            }}
          >
            Desconectar WhatsApp
          </Button>
        ) : null}
        {whatsapp.data?.connection?.last_error ? (
          <p className="mt-2 text-sm text-destructive">{whatsapp.data.connection.last_error}</p>
        ) : null}
      </section>

      {notice ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
