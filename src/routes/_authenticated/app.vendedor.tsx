import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus } from "lucide-react";
import { useState } from "react";
import { SafeImage } from "@/components/app/safe-image";

import { PageHeader } from "@/components/app/states";
import { Badge } from "@/components/ui/badge";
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
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/hooks/use-workspace";
import {
  addKnowledge,
  createAgent,
  deleteAgent,
  listKnowledge,
  removeKnowledge,
  saveAgent,
  setAgentActive,
} from "@/lib/agent.functions";
import { saveBusinessProfile } from "@/lib/workspace.functions";
import { limitLine } from "@/lib/plan-catalog";
import { uploadMedia } from "@/lib/media.functions";
import { readImageFile } from "@/lib/image-upload";

export const Route = createFileRoute("/_authenticated/app/vendedor")({
  head: () => ({
    meta: [
      { title: "Meu vendedor de IA — Vendra" },
      {
        name: "description",
        content: "Gerencie as informações e o atendimento do vendedor de IA da sua empresa.",
      },
      { property: "og:title", content: "Meu vendedor de IA — Vendra" },
      {
        property: "og:description",
        content: "Gerencie as informações e o atendimento do vendedor de IA da sua empresa.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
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

type AgentRow = {
  id: string;
  name: string;
  role_title: string;
  personality: string;
  objective: string;
  greeting: string | null;
  custom_instructions: string | null;
  handoff_rules: string | null;
  is_active: boolean;
  avatar_url: string | null;
  adaptive_enabled: boolean;
};

function AgentPage() {
  const { data: workspace } = useWorkspace();
  const queryClient = useQueryClient();
  const organizationId = workspace?.organization?.id;
  const agents = (workspace?.agents ?? []) as AgentRow[];
  const entitlements = workspace?.entitlements;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selected = agents.find((item) => item.id === selectedId) ?? agents[0] ?? null;

  const addAgent = useServerFn(createAgent);
  const dropAgent = useServerFn(deleteAgent);
  const upload = useServerFn(uploadMedia);
  const toggleAgent = useServerFn(setAgentActive);

  const limit = Number(entitlements?.limits?.["agentes"] ?? 0);
  const used = agents.length;
  const canCreate = limit > 0 && used < limit;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["workspace"] });

  const create = useMutation({
    mutationFn: async () => {
      if (!organizationId) throw new Error("Conta indisponível.");
      return addAgent({
        data: {
          organizationId,
          name: `Vendedor ${used + 1}`,
          role_title: "Vendedor virtual",
          personality: "amigavel",
          objective: "vender",
        },
      });
    },
    onSuccess: async (result) => {
      setNotice("Novo vendedor criado. Ajuste o nome e o jeito de falar abaixo.");
      setSelectedId(result.id);
      await refresh();
    },
    onError: (error: Error) => setNotice(error.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => dropAgent({ data: { id, organizationId: organizationId! } }),
    onSuccess: async () => {
      setNotice("Vendedor excluído.");
      setSelectedId(null);
      await refresh();
    },
    onError: (error: Error) => setNotice(error.message),
  });

  const toggle = useMutation({
    mutationFn: async (agent: AgentRow) =>
      toggleAgent({
        data: { id: agent.id, organizationId: organizationId!, is_active: !agent.is_active },
      }),
    onSuccess: async () => {
      await refresh();
    },
    onError: (error: Error) => setNotice(error.message),
  });

  return (
    <div>
      <PageHeader
        title="Seus vendedores de IA"
        description="Defina como cada vendedor fala, o que ele sabe e quando deve chamar você."
        action={
          canCreate ? (
            <Button onClick={() => create.mutate()} disabled={create.isPending}>
              <Plus className="mr-1 size-4" aria-hidden />
              {create.isPending ? "Criando…" : "Novo vendedor"}
            </Button>
          ) : (
            <Button asChild variant="outline">
              <Link to="/app/assinatura">Aumentar limite de vendedores</Link>
            </Button>
          )
        }
      />

      <section className="mb-6 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Seu plano {entitlements?.planName ?? ""} inclui {limitLine("agentes", limit)}. Você usa{" "}
            {used}.
          </p>
          {!canCreate ? (
            <p className="text-sm font-medium">Você chegou ao limite de vendedores do seu plano.</p>
          ) : null}
        </div>

        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {agents.map((agent) => (
            <li
              key={agent.id}
              className={`flex items-center justify-between gap-3 rounded-lg border p-3 ${
                selected?.id === agent.id ? "border-primary" : "border-border"
              }`}
            >
              <button
                type="button"
                className="text-left"
                onClick={() => setSelectedId(agent.id)}
                aria-pressed={selected?.id === agent.id}
              >
                <span className="flex items-center gap-2 text-sm font-medium">
                  <SafeImage
                    src={agent.avatar_url}
                    alt={`Foto de ${agent.name}`}
                    className="size-8 shrink-0 rounded-full"
                    fallback={
                      <span className="text-xs font-semibold">{agent.name.slice(0, 1)}</span>
                    }
                  />
                  {agent.name}
                </span>
                <span className="block text-xs text-muted-foreground">{agent.role_title}</span>
              </button>
              <div className="flex items-center gap-2">
                <Badge variant={agent.is_active ? "default" : "secondary"}>
                  {agent.is_active ? "Ativo" : "Pausado"}
                </Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  loading={toggle.isPending && toggle.variables?.id === agent.id}
                  loadingText={agent.is_active ? "Pausando…" : "Ativando…"}
                  onClick={() => toggle.mutate(agent)}
                >
                  {agent.is_active ? "Pausar" : "Ativar"}
                </Button>
                {agents.length > 1 ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={remove.isPending && remove.variables === agent.id}
                    loadingText="Excluindo…"
                    onClick={() => remove.mutate(agent.id)}
                  >
                    Excluir
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>

        {notice ? (
          <p role="status" className="mt-3 text-sm text-muted-foreground">
            {notice}
          </p>
        ) : null}
      </section>

      {selected && organizationId ? (
        <AgentEditor key={selected.id} agent={selected} organizationId={organizationId} />
      ) : null}
    </div>
  );
}

function AgentEditor({ agent, organizationId }: { agent: AgentRow; organizationId: string }) {
  const { data: workspace } = useWorkspace();
  const queryClient = useQueryClient();
  const business = workspace?.business;

  const persistAgent = useServerFn(saveAgent);
  const persistBusiness = useServerFn(saveBusinessProfile);
  const upload = useServerFn(uploadMedia);
  const fetchKnowledge = useServerFn(listKnowledge);
  const createKnowledge = useServerFn(addKnowledge);
  const dropKnowledge = useServerFn(removeKnowledge);

  const [agentForm, setAgentForm] = useState({
    name: agent.name,
    role_title: agent.role_title,
    personality: agent.personality,
    objective: agent.objective,
    greeting: agent.greeting ?? "",
    custom_instructions: agent.custom_instructions ?? "",
    handoff_rules: agent.handoff_rules ?? "",
    avatar_url: agent.avatar_url ?? "",
    adaptive_enabled: agent.adaptive_enabled,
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
    queryFn: () => fetchKnowledge({ data: { organizationId } }),
  });

  const saveAll = useMutation({
    mutationFn: async () => {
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
          avatar_url: agentForm.avatar_url.startsWith("data:")
            ? null
            : agentForm.avatar_url || null,
          is_active: agent.is_active,
          adaptive_enabled: agentForm.adaptive_enabled,
        },
      });
      await persistBusiness({ data: { organizationId, ...businessForm } });
      if (agentForm.avatar_url.startsWith("data:")) {
        await upload({
          data: {
            organizationId,
            entity: "agent",
            entityId: agent.id,
            dataUrl: agentForm.avatar_url,
          },
        });
      }
    },
    onSuccess: () => {
      setStatus("Alterações salvas.");
      void queryClient.invalidateQueries({ queryKey: ["workspace"] });
    },
    onError: (error: Error) => setStatus(error.message),
  });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Editando {agent.name}</h2>
        <Button
          onClick={() => saveAll.mutate()}
          loading={saveAll.isPending}
          loadingText="Salvando vendedor…"
        >
          Salvar alterações
        </Button>
      </div>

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

        <TabsContent
          value="perfil"
          className="mt-4 space-y-4 rounded-xl border border-border bg-card p-5"
        >
          <div className="space-y-2">
            <Label htmlFor="agentAvatar">Foto ou avatar</Label>
            <div className="flex items-center gap-3">
              <SafeImage
                src={agentForm.avatar_url || null}
                alt="Prévia do vendedor"
                className="size-14 shrink-0 rounded-full"
                fallback={<span className="font-semibold">{agentForm.name.slice(0, 1)}</span>}
              />
              <Input
                id="agentAvatar"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  try {
                    setStatus(null);
                    const image = await readImageFile(file);
                    setAgentForm((current) => ({ ...current, avatar_url: image }));
                  } catch (imageError) {
                    setStatus(
                      imageError instanceof Error
                        ? imageError.message
                        : "Não conseguimos preparar a imagem.",
                    );
                  } finally {
                    event.target.value = "";
                  }
                }}
              />
            </div>
          </div>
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

        <TabsContent
          value="negocio"
          className="mt-4 space-y-4 rounded-xl border border-border bg-card p-5"
        >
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
                onChange={(event) =>
                  setBusinessForm({ ...businessForm, [field]: event.target.value })
                }
              />
            </div>
          ))}
        </TabsContent>

        <TabsContent
          value="conhecimento"
          className="mt-4 space-y-4 rounded-xl border border-border bg-card p-5"
        >
          <p className="text-sm text-muted-foreground">
            Perguntas frequentes e informações verificadas. Quando algo não estiver aqui, seu
            vendedor avisa que vai confirmar com você em vez de inventar.
          </p>
          <div className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
            <Input
              value={knowledgeForm.title}
              onChange={(event) =>
                setKnowledgeForm({ ...knowledgeForm, title: event.target.value })
              }
              placeholder="Título"
              aria-label="Título"
            />
            <Input
              value={knowledgeForm.content}
              onChange={(event) =>
                setKnowledgeForm({ ...knowledgeForm, content: event.target.value })
              }
              placeholder="Resposta"
              aria-label="Resposta"
            />
            <Button
              variant="outline"
              onClick={async () => {
                if (knowledgeForm.title.length < 2) return;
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
                    await dropKnowledge({ data: { id: entry.id, organizationId } });
                    void knowledge.refetch();
                  }}
                >
                  Remover
                </Button>
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent
          value="regras"
          className="mt-4 space-y-4 rounded-xl border border-border bg-card p-5"
        >
          <div className="space-y-2">
            <Label htmlFor="custom_instructions">Instruções adicionais</Label>
            <Textarea
              id="custom_instructions"
              rows={12}
              className="min-h-64 resize-y"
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
              onChange={(event) =>
                setAgentForm({ ...agentForm, handoff_rules: event.target.value })
              }
              placeholder="Ex.: pedidos acima de R$ 1.000 ou reclamações."
            />
          </div>
          <div className="rounded-lg border border-border bg-muted/40 p-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
              <div className="min-w-0">
                <Label htmlFor="adaptiveSeller">Vendedor Adaptativo</Label>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ajusta o comprimento, a formalidade e o nível de detalhe conforme a conversa, sem
                  mudar as regras da empresa.
                  {workspace?.entitlements?.capabilities.includes("vendedor_adaptativo_aprimorado")
                    ? " Seu plano Scale inclui a versão aprimorada, com comparações e recomendações mais avançadas."
                    : ""}
                </p>
              </div>
              {workspace?.entitlements?.capabilities.includes("vendedor_adaptativo") ? (
                <Switch
                  id="adaptiveSeller"
                  checked={agentForm.adaptive_enabled}
                  onCheckedChange={(checked) =>
                    setAgentForm({ ...agentForm, adaptive_enabled: checked })
                  }
                  aria-label="Ativar Vendedor Adaptativo"
                />
              ) : (
                <Badge variant="secondary">Pro e Scale</Badge>
              )}
            </div>
            {!workspace?.entitlements?.capabilities.includes("vendedor_adaptativo") ? (
              <Button asChild size="sm" variant="outline" className="mt-3">
                <Link to="/app/assinatura">Conhecer os planos com Vendedor Adaptativo</Link>
              </Button>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                Salve as alterações para aplicar esta escolha.
              </p>
            )}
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
