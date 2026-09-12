import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MessageSquare } from "lucide-react";
import { useState } from "react";

import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/hooks/use-workspace";
import { relativeTime } from "@/lib/format";
import {
  getConversation,
  listConversations,
  sendHumanMessage,
  sendSimulatedMessage,
  setConversationMode,
  startSimulation,
} from "@/lib/conversations.functions";

export const Route = createFileRoute("/_authenticated/app/conversas")({
  component: ConversationsPage,
});

function ConversationsPage() {
  const { data: workspace } = useWorkspace();
  const organizationId = workspace?.organization?.id;
  const queryClient = useQueryClient();

  const fetchList = useServerFn(listConversations);
  const fetchOne = useServerFn(getConversation);
  const create = useServerFn(startSimulation);
  const sendToAI = useServerFn(sendSimulatedMessage);
  const sendAsHuman = useServerFn(sendHumanMessage);
  const changeMode = useServerFn(setConversationMode);

  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);

  const conversations = useQuery({
    queryKey: ["conversations", organizationId],
    enabled: Boolean(organizationId),
    queryFn: () => fetchList({ data: { organizationId: organizationId! } }),
  });

  const thread = useQuery({
    queryKey: ["conversation", selected],
    enabled: Boolean(selected && organizationId),
    queryFn: () => fetchOne({ data: { conversationId: selected!, organizationId: organizationId! } }),
  });

  const refreshThread = () => {
    void queryClient.invalidateQueries({ queryKey: ["conversation", selected] });
    void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    void queryClient.invalidateQueries({ queryKey: ["workspace"] });
  };

  const send = useMutation({
    mutationFn: async () => {
      const mode = thread.data?.conversation.mode;
      const payload = { organizationId: organizationId!, conversationId: selected!, message };
      return mode === "ai" ? sendToAI({ data: payload }) : sendAsHuman({ data: payload });
    },
    onSuccess: () => {
      setMessage("");
      setError(null);
      refreshThread();
    },
    onError: (mutationError: Error) => setError(mutationError.message),
  });

  const startNew = useMutation({
    mutationFn: () => create({ data: { organizationId: organizationId! } }),
    onSuccess: (result) => {
      setSelected(result.conversationId);
      refreshThread();
    },
  });

  const conversation = thread.data?.conversation;

  return (
    <div>
      <PageHeader
        title="Conversas"
        description="Simulações e atendimentos reais aparecem aqui."
        action={
          <Button onClick={() => startNew.mutate()} disabled={startNew.isPending}>
            Testar vendedor
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="rounded-xl border border-border bg-card p-2">
          {conversations.isLoading ? (
            <LoadingState rows={3} />
          ) : conversations.isError ? (
            <ErrorState
              title="Não conseguimos carregar suas conversas agora."
              onRetry={() => void conversations.refetch()}
            />
          ) : !conversations.data?.length ? (
            <div className="p-3">
              <EmptyState
                icon={<MessageSquare className="size-7" aria-hidden />}
                title="Nenhuma conversa ainda."
                description="Quando seus clientes começarem a falar com seu vendedor, as conversas aparecem aqui. Enquanto isso, faça um teste."
                action={<Button onClick={() => startNew.mutate()}>Testar vendedor</Button>}
              />
            </div>
          ) : (
            <ul className="space-y-1">
              {conversations.data.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(item.id)}
                    className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                      selected === item.id ? "bg-primary/10 text-primary" : "hover:bg-muted"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-medium">{item.title ?? "Conversa"}</span>
                      {item.is_simulation ? (
                        <span className="rounded-full border border-border px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                          Simulação
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {relativeTime(item.last_message_at)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex min-h-[420px] flex-col rounded-xl border border-border bg-card">
          {!selected ? (
            <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
              Escolha uma conversa ao lado ou inicie um teste.
            </div>
          ) : thread.isLoading ? (
            <div className="p-4">
              <LoadingState rows={3} />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
                <div className="text-sm">
                  <p className="font-medium">{conversation?.title ?? "Conversa"}</p>
                  <p className="text-xs text-muted-foreground">
                    {conversation?.is_simulation
                      ? "Simulação — nada é enviado pelo WhatsApp"
                      : "Atendimento real"}
                    {" · "}
                    {conversation?.mode === "ai" ? "Vendedor IA respondendo" : "Atendimento humano"}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await changeMode({
                      data: {
                        organizationId: organizationId!,
                        conversationId: selected,
                        mode: conversation?.mode === "ai" ? "human" : "ai",
                      },
                    });
                    refreshThread();
                  }}
                >
                  {conversation?.mode === "ai" ? "Assumir atendimento" : "Voltar para a IA"}
                </Button>
              </div>

              <ul className="flex-1 space-y-3 overflow-y-auto p-4">
                {(thread.data?.messages ?? []).map((item) => (
                  <li
                    key={item.id}
                    className={`flex ${item.author === "customer" ? "justify-start" : "justify-end"}`}
                  >
                    <div
                      className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                        item.author === "customer"
                          ? "bg-muted text-foreground"
                          : "bg-primary text-primary-foreground"
                      }`}
                    >
                      {item.content}
                    </div>
                  </li>
                ))}
              </ul>

              {error ? (
                <p role="alert" className="px-4 pb-2 text-sm text-destructive">
                  {error}
                </p>
              ) : null}

              <form
                className="flex gap-2 border-t border-border p-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (message.trim()) send.mutate();
                }}
              >
                <Input
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder={
                    conversation?.mode === "ai"
                      ? "Escreva como se fosse o cliente"
                      : "Escreva sua resposta"
                  }
                  aria-label="Mensagem"
                />
                <Button type="submit" disabled={send.isPending || !message.trim()}>
                  {send.isPending ? "Enviando…" : "Enviar"}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
