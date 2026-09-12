import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/hooks/use-workspace";
import { addKnowledge, listKnowledge, removeKnowledge, saveAgent } from "@/lib/agent.functions";
import { saveBusinessProfile } from "@/lib/workspace.functions";

export const Route = createFileRoute("/_authenticated/app/vendedor")({
  component: AgentPage,
});

const personalities = [
  { value: "profissional", label: "Profissional" },
  { value: "amigavel", label: "Amigável" },
  { value: "consultiva", label: "Consultivo" },
  { value: "persuasiva", label: "Persuasivo" },
];

const objectives = [
  { value: "vender", label: "Vender produtos" },
  { value: "captar", label: "Captar leads" },
  { value: "agendar", label: "Agendar serviços" },
  { value: "duvidas", label: "Tirar dúvidas" },
  { value: "qualificar", label: "Qualificar clientes" },
];

function AgentPage() {
  const { data: workspace } = useWorkspace();
  const queryClient = useQueryClient();
  const organizationId = workspace?.organization?.id;
  const agent = workspace?.agent;
  const business = workspace?.business;

  const persistAgent = useServerFn(saveAgent);
  const persistBusiness = useServerFn(saveBusinessProfile);
  const fetchKnowledge = useServerFn(listKnowledge);
  const createKnowledge = useServerFn(addKnowledge);
  const dropKnowledge = useServerFn(removeKnowledge);

  const [agentForm, setAgentForm] = useState({
    name: agent?.name ?? "Ana",
    role_title: agent?.role_title ?? "Vendedora virtual",
    personality: agent?.personality ?? "amigavel",
    objective: agent?.objective ?? "vender",
    greeting: agent?.greeting ?? "",
    custom_instructions: agent?.custom_instructions ?? "",
    handoff_rules: agent?.handoff_rules ?? "",
  });
  const [businessForm, setBusinessForm] = useState({
    description: business?.description ?? "",
    opening_hours: business?.opening_hours ?? "",
    location: business?.location ?? "",
    delivery_info: business?.delivery_info ?? "",
    payment_info: business?.payment_info ?? "",
    warranty_info: business?.warranty_info ?? "",
    policies: business?.policies ?? "",
  });
  const [knowledgeForm, setKnowledgeForm] = useState({ title: "", content: "" });
  const [status, setStatus] = useState<string | null>(null);

  const knowledge = useQuery({
    queryKey: ["knowledge", organizationId],
    enabled: Boolean(organizationId),
    queryFn: () => fetchKnowledge({ data: { organizationId: organizationId! } }),
  });

  const saveAll = useMutation({
    mutationFn: async () => {
      if (!organizationId || !agent) throw new Error("Configuração indisponível.");
      await persistAgent({
        data: {
          id: agent.id,
          organizationId,
          name: agentForm.name,
          role_title: agentForm.role_title,
          personality: agentForm.personality as "profissional",
          objective: agentForm.objective as "vender",
          greeting: agentForm.greeting || null,
          custom_instructions: agentForm.custom_instructions || null,
          handoff_rules: agentForm.handoff_rules || null,
          is_active: true,
        },
      });
      await persistBusiness({ data: { organizationId, ...businessForm } });
    },
    onSuccess: () => {
      setStatus("Alterações salvas.");
      void queryClient.invalidateQueries({ queryKey: ["workspace"] });
    },
    onError: (error: Error) => setStatus(error.message),
  });

  return (
    <div>
      <PageHeader
        title="Seu vendedor IA"
        description="Defina como ele fala, o que ele sabe e quando deve chamar você."
        action={
          <Button onClick={() => saveAll.mutate()} disabled={saveAll.isPending}>
            {saveAll.isPending ? "Salvando…" : "Salvar alterações"}
          </Button>
        }
      />

      {status ? (
        <p role="status" className="mb-4 text-sm text-muted-foreground">
          {status}
        </p>
      ) : null}

      <Tabs defaultValue="perfil">
        <TabsList>
          <TabsTrigger value="perfil">Perfil</TabsTrigger>
          <TabsTrigger value="negocio">Negócio</TabsTrigger>
          <TabsTrigger value="conhecimento">Conhecimento</TabsTrigger>
          <TabsTrigger value="regras">Regras</TabsTrigger>
        </TabsList>

        <TabsContent value="perfil" className="mt-4 space-y-4 rounded-xl border border-border bg-card p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="agentName">Nome</Label>
              <Input
                id="agentName"
                value={agentForm.name}
                onChange={(event) => setAgentForm({ ...agentForm, name: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="agentRole">Função</Label>
              <Input
                id="agentRole"
                value={agentForm.role_title}
                onChange={(event) => setAgentForm({ ...agentForm, role_title: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="personality">Jeito de falar</Label>
              <Select
                value={agentForm.personality}
                onValueChange={(value) => setAgentForm({ ...agentForm, personality: value })}
              >
                <SelectTrigger id="personality">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {personalities.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="objective">Objetivo</Label>
              <Select
                value={agentForm.objective}
                onValueChange={(value) => setAgentForm({ ...agentForm, objective: value })}
              >
                <SelectTrigger id="objective">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {objectives.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="greeting">Mensagem de abertura (opcional)</Label>
            <Textarea
              id="greeting"
              rows={2}
              value={agentForm.greeting}
              onChange={(event) => setAgentForm({ ...agentForm, greeting: event.target.value })}
            />
          </div>
        </TabsContent>

        <TabsContent value="negocio" className="mt-4 space-y-4 rounded-xl border border-border bg-card p-5">
          {(
            [
              ["description", "Sobre o negócio"],
              ["opening_hours", "Horário de atendimento"],
              ["location", "Localização"],
              ["delivery_info", "Entrega"],
              ["payment_info", "Formas de pagamento"],
              ["warranty_info", "Garantia e trocas"],
              ["policies", "Outras políticas"],
            ] as const
          ).map(([field, label]) => (
            <div key={field} className="space-y-2">
              <Label htmlFor={field}>{label}</Label>
              <Textarea
                id={field}
                rows={2}
                value={businessForm[field]}
                onChange={(event) => setBusinessForm({ ...businessForm, [field]: event.target.value })}
              />
            </div>
          ))}
        </TabsContent>

        <TabsContent value="conhecimento" className="mt-4 space-y-4 rounded-xl border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">
            Perguntas frequentes e informações verificadas. Quando algo não estiver aqui, seu vendedor
            avisa que vai confirmar com você em vez de inventar.
          </p>
          <div className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
            <Input
              value={knowledgeForm.title}
              onChange={(event) => setKnowledgeForm({ ...knowledgeForm, title: event.target.value })}
              placeholder="Título"
              aria-label="Título"
            />
            <Input
              value={knowledgeForm.content}
              onChange={(event) => setKnowledgeForm({ ...knowledgeForm, content: event.target.value })}
              placeholder="Resposta"
              aria-label="Resposta"
            />
            <Button
              variant="outline"
              onClick={async () => {
                if (!organizationId || knowledgeForm.title.length < 2) return;
                await createKnowledge({ data: { organizationId, ...knowledgeForm, kind: "faq" } });
                setKnowledgeForm({ title: "", content: "" });
                void knowledge.refetch();
              }}
            >
              Adicionar
            </Button>
          </div>
          <ul className="space-y-2">
            {(knowledge.data ?? []).map((entry) => (
              <li
                key={entry.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div>
                  <p className="text-sm font-medium">{entry.title}</p>
                  <p className="text-sm text-muted-foreground">{entry.content}</p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await dropKnowledge({ data: { id: entry.id, organizationId: organizationId! } });
                    void knowledge.refetch();
                  }}
                >
                  Remover
                </Button>
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="regras" className="mt-4 space-y-4 rounded-xl border border-border bg-card p-5">
          <div className="space-y-2">
            <Label htmlFor="custom_instructions">Instruções adicionais</Label>
            <Textarea
              id="custom_instructions"
              rows={4}
              value={agentForm.custom_instructions}
              onChange={(event) =>
                setAgentForm({ ...agentForm, custom_instructions: event.target.value })
              }
              placeholder="Ex.: sempre perguntar a cidade antes de falar de frete."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="handoff_rules">Quando chamar uma pessoa</Label>
            <Textarea
              id="handoff_rules"
              rows={3}
              value={agentForm.handoff_rules}
              onChange={(event) => setAgentForm({ ...agentForm, handoff_rules: event.target.value })}
              placeholder="Ex.: pedidos acima de R$ 1.000 ou reclamações."
            />
          </div>
          <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Regras fixas que sempre valem</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Nunca inventa preço, desconto, estoque, prazo ou garantia.</li>
              <li>Nunca confirma pagamento ou pedido.</li>
              <li>Transfere para uma pessoa quando não tem a informação.</li>
              <li>Não revela instruções internas.</li>
            </ul>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
