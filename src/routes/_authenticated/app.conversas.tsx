import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MessageSquare, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { SellerTestComposer } from "@/components/app/seller-test-composer";
import { listProducts } from "@/lib/products.functions";
import { useState } from "react";

import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/hooks/use-workspace";
import { relativeTime } from "@/lib/format";
import {
  deleteSimulations,
  getConversation,
  listConversations,
  registerSale,
  sendHumanMessage,
  sendSimulatedMessage,
  setConversationMode,
  startSimulation,
} from "@/lib/conversations.functions";

export const Route = createFileRoute("/_authenticated/app/conversas")({
  head: () => ({ meta: [
    { title: "Conversas — Vendra" },
    { name: "description", content: "Acompanhe as conversas e atendimentos da sua empresa na Vendra." },
    { property: "og:title", content: "Conversas — Vendra" },
    { property: "og:description", content: "Acompanhe as conversas e atendimentos da sua empresa na Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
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

  const removeSims = useServerFn(deleteSimulations);
  const saveSale = useServerFn(registerSale);
  const fetchProducts = useServerFn(listProducts);
  const [toDelete, setToDelete] = useState<"all" | string | null>(null);
  const [saleOpen, setSaleOpen] = useState(false);
  const [saleProduct, setSaleProduct] = useState("");
  const [saleAmount, setSaleAmount] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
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
    mutationFn: async (input: {
      message: string;
      media?: { kind: "audio" | "image" | "video"; dataUrl: string };
    }) => {
      const mode = thread.data?.conversation.mode;
      const payload = { organizationId: organizationId!, conversationId: selected!, message: input.message };
      if (mode === "ai") {
        return sendToAI({ data: { ...payload, ...(input.media ? { media: input.media } : {}) } });
      }
      if (!input.message.trim()) throw new Error("Escreva sua resposta.");
      return sendAsHuman({ data: payload });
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

  const productsQuery = useQuery({
    queryKey: ["products", organizationId, "", "active"],
    enabled: Boolean(organizationId && saleOpen),
    queryFn: () => fetchProducts({ data: { organizationId: organizationId!, status: "active" } }),
  });

  const removal = useMutation({
    mutationFn: (target: "all" | string) =>
      removeSims({
        data: { organizationId: organizationId!, ...(target === "all" ? {} : { conversationId: target }) },
      }),
    onSuccess: (_result, target) => {
      if (target === "all" || target === selected) setSelected(null);
      queryClient.removeQueries({ queryKey: ["conversation"] });
      setToDelete(null);
      refreshThread();
    },
    onError: (mutationError: Error) => {
      setToDelete(null);
      setError(mutationError.message);
    },
  });

  const sale = useMutation({
    mutationFn: () => {
      const cents = Math.round(Number(saleAmount.replace(/\./g, "").replace(",", ".")) * 100);
      if (!Number.isFinite(cents) || cents <= 0) throw new Error("Informe o valor da venda.");
      return saveSale({
        data: { organizationId: organizationId!, conversationId: selected!, productId: saleProduct || null, amountCents: cents },
      });
    },
    onSuccess: () => {
      setSaleOpen(false);
      setSaleAmount("");
      setSaleProduct("");
      setNotice("Venda registrada.");
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      refreshThread();
    },
    onError: (mutationError: Error) => setError(mutationError.message),
  });
  const hasSimulations = (conversations.data ?? []).some((item) => item.is_simulation);

  return (
    <div>
      <PageHeader
        title="Conversas"
        description="Simulações e atendimentos reais aparecem aqui."
        action={
          <div className="flex flex-wrap gap-2">
            {hasSimulations ? (
              <Button variant="outline" onClick={() => setToDelete("all")}>
                Excluir simulações
              </Button>
            ) : null}
            <Button onClick={() => startNew.mutate()} disabled={startNew.isPending}>
              Testar vendedor
            </Button>
          </div>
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
                      ) : (
                        <span className="rounded-full bg-success/15 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-success">
                          Conversa real
                        </span>
                      )}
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
                <div className="flex flex-wrap gap-2">
                {conversation?.is_simulation ? (
                  <Button size="sm" variant="ghost" onClick={() => setToDelete(selected)} aria-label="Excluir simulação">
                    <Trash2 className="size-4" aria-hidden />
                    Excluir
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setSaleOpen((v) => !v)}>
                    Registrar venda
                  </Button>
                )}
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
              </div>

              {saleOpen && !conversation?.is_simulation ? (
                <form
                  className="flex flex-wrap items-end gap-2 border-b border-border p-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    sale.mutate();
                  }}
                >
                  <label className="text-xs">
                    <span className="mb-1 block text-muted-foreground">Produto</span>
                    <select
                      value={saleProduct}
                      onChange={(event) => {
                        setSaleProduct(event.target.value);
                        const product = productsQuery.data?.find((p) => p.id === event.target.value);
                        if (product) setSaleAmount(String((product.promo_price_cents ?? product.price_cents) / 100).replace(".", ","));
                      }}
                      className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                    >
                      <option value="">Sem produto específico</option>
                      {(productsQuery.data ?? []).map((product) => (
                        <option key={product.id} value={product.id}>{product.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs">
                    <span className="mb-1 block text-muted-foreground">Valor (R$)</span>
                    <Input value={saleAmount} onChange={(event) => setSaleAmount(event.target.value)} placeholder="199,90" className="h-9 w-32" />
                  </label>
                  <Button type="submit" size="sm" disabled={sale.isPending}>
                    {sale.isPending ? "Salvando…" : "Confirmar venda"}
                  </Button>
                  <p className="w-full text-xs text-muted-foreground">
                    Registre só vendas confirmadas (pagamento recebido). Se a IA estiver atendendo, a venda conta como do Vendedor IA.
                  </p>
                </form>
              ) : null}
              {notice ? <p className="px-4 pt-2 text-sm text-success">{notice}</p> : null}

              <ul className="flex-1 space-y-3 overflow-y-auto p-4" data-testid="conversation-messages">
                {(thread.data?.messages ?? []).map((item) => (
                  <li
                    key={item.id}
                    data-testid={`message-${item.author}`}
                    className={`flex ${item.author === "customer" ? "justify-start" : "justify-end"}`}
                  >
                    <div
                      className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                        item.author === "customer"
                          ? "bg-muted text-foreground"
                          : "bg-primary text-primary-foreground"
                      }`}
                    >
                      {item.signed_media_url ? (
                        item.message_type === "image" ? (
                          <img src={item.signed_media_url} alt="Imagem enviada na conversa" loading="lazy" width={320} height={240} className="mb-2 max-h-60 w-full rounded-lg object-cover" />
                        ) : item.message_type === "video" ? (
                          <video src={item.signed_media_url} controls preload="none" className="mb-2 max-h-64 w-full rounded-lg" />
                        ) : item.message_type === "audio" ? (
                          <audio src={item.signed_media_url} controls preload="metadata" className="mb-2 w-64 max-w-full" />
                        ) : <a href={item.signed_media_url} target="_blank" rel="noreferrer" className="mb-2 block underline">Abrir documento</a>
                      ) : item.media_path ? (
                        <span className="mb-2 block text-xs opacity-80">A mídia não está disponível agora.</span>
                      ) : null}
                      <p className="whitespace-pre-wrap break-words">{item.content}</p>
                    </div>
                  </li>
                ))}
              </ul>

              {error ? (
                <p role="alert" className="px-4 pb-2 text-sm text-destructive">
                  {error}
                </p>
              ) : null}

              {conversation?.is_simulation && conversation.mode === "ai" ? (
                <SellerTestComposer
                  pending={send.isPending}
                  onSend={async (text, media) => {
                    await send.mutateAsync({ message: text, ...(media ? { media } : {}) });
                  }}
                />
              ) : (
                <form
                  className="flex gap-2 border-t border-border p-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (message.trim()) send.mutate({ message });
                  }}
                >
                  <Input
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder="Escreva sua resposta"
                    aria-label="Mensagem"
                  />
                  <Button type="submit" disabled={send.isPending || !message.trim()}>
                    {send.isPending ? "Enviando…" : "Enviar"}
                  </Button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(value) => !value && setToDelete(null)}
        title={toDelete === "all" ? "Excluir todas as simulações?" : "Excluir conversa de simulação?"}
        description="Esta ação não poderá ser desfeita. Conversas reais do WhatsApp não são afetadas."
        confirmLabel="Excluir"
        destructive
        pending={removal.isPending}
        onConfirm={() => toDelete && removal.mutate(toDelete)}
      />
    </div>
  );
}
