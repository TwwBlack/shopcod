import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MessageSquare, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { MessageMedia } from "@/components/app/message-media";
import { SellerTestComposer } from "@/components/app/seller-test-composer";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/hooks/use-workspace";
import { formatTime, relativeTime } from "@/lib/format";
import { visibleMessageText } from "@/lib/media-validation";
import type { IncomingMediaKind } from "@/lib/multimodal";
import { listProducts } from "@/lib/products.functions";
import { cn } from "@/lib/utils";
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
  head: () => ({
    meta: [
      { title: "Conversas — Vendra" },
      {
        name: "description",
        content: "Acompanhe as conversas e atendimentos da sua empresa na Vendra.",
      },
      { property: "og:title", content: "Conversas — Vendra" },
      {
        property: "og:description",
        content: "Acompanhe as conversas e atendimentos da sua empresa na Vendra.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConversationsPage,
});

type Processing = "text" | IncomingMediaKind;

function processingLabel(kind: Processing) {
  switch (kind) {
    case "audio":
      return "Vendedor transcrevendo o áudio…";
    case "image":
      return "Vendedor analisando a imagem…";
    case "video":
      return "Vendedor analisando o vídeo…";
    default:
      return "Vendedor digitando…";
  }
}

// A URL assinada das mídias vale 5 minutos; renovar um pouco antes evita links vencidos.
const SIGNED_URL_REFRESH_MS = 4 * 60 * 1000;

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
  const [processing, setProcessing] = useState<Processing | null>(null);
  const messageList = useRef<HTMLUListElement>(null);

  const conversations = useQuery({
    queryKey: ["conversations", organizationId],
    enabled: Boolean(organizationId),
    queryFn: () => fetchList({ data: { organizationId: organizationId! } }),
  });

  const thread = useQuery({
    queryKey: ["conversation", selected],
    enabled: Boolean(selected && organizationId),
    refetchInterval: SIGNED_URL_REFRESH_MS,
    queryFn: () =>
      fetchOne({ data: { conversationId: selected!, organizationId: organizationId! } }),
  });

  const messageCount = thread.data?.messages.length ?? 0;

  // Mantém a última mensagem (ou o indicador "digitando") à vista.
  useEffect(() => {
    const list = messageList.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messageCount, processing, selected]);

  // Devolve a promessa para a mutação esperar a lista atualizar antes de liberar o envio.
  const refreshThread = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["conversation", selected] }),
      queryClient.invalidateQueries({ queryKey: ["conversations"] }),
      queryClient.invalidateQueries({ queryKey: ["workspace"] }),
    ]);

  const send = useMutation({
    mutationFn: async (input: {
      message: string;
      media?: { kind: "audio" | "image" | "video"; dataUrl: string };
    }) => {
      const mode = thread.data?.conversation.mode;
      const payload = {
        organizationId: organizationId!,
        conversationId: selected!,
        message: input.message,
      };
      if (mode === "ai") {
        return sendToAI({ data: { ...payload, ...(input.media ? { media: input.media } : {}) } });
      }
      if (!input.message.trim()) throw new Error("Escreva sua resposta.");
      return sendAsHuman({ data: payload });
    },
    onMutate: (input) => {
      setError(null);
      if (thread.data?.conversation.mode === "ai") setProcessing(input.media?.kind ?? "text");
    },
    onSuccess: async () => {
      setMessage("");
      await refreshThread();
    },
    onError: (mutationError: Error) => setError(mutationError.message),
    onSettled: () => setProcessing(null),
  });

  const startNew = useMutation({
    mutationFn: () => create({ data: { organizationId: organizationId! } }),
    onSuccess: (result) => {
      setSelected(result.conversationId);
      setError(null);
      setNotice(null);
      void refreshThread();
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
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
        data: {
          organizationId: organizationId!,
          ...(target === "all" ? {} : { conversationId: target }),
        },
      }),
    onSuccess: (_result, target) => {
      if (target === "all" || target === selected) setSelected(null);
      queryClient.removeQueries({ queryKey: ["conversation"] });
      setToDelete(null);
      setError(null);
      toast.success(target === "all" ? "Simulações excluídas." : "Simulação excluída.");
      void refreshThread();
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
        data: {
          organizationId: organizationId!,
          conversationId: selected!,
          productId: saleProduct || null,
          amountCents: cents,
        },
      });
    },
    onSuccess: () => {
      setSaleOpen(false);
      setSaleAmount("");
      setSaleProduct("");
      setNotice("Venda registrada.");
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void refreshThread();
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
              <Button
                variant="outline"
                onClick={() => setToDelete("all")}
                disabled={send.isPending}
              >
                Excluir simulações
              </Button>
            ) : null}
            <Button onClick={() => startNew.mutate()} disabled={startNew.isPending}>
              Testar vendedor
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="min-w-0 rounded-xl border border-border bg-card p-2">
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
                    onClick={() => {
                      setSelected(item.id);
                      setError(null);
                      setNotice(null);
                    }}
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

        <div className="flex min-h-[420px] min-w-0 flex-col rounded-xl border border-border bg-card">
          {!selected ? (
            <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
              Escolha uma conversa ao lado ou inicie um teste.
            </div>
          ) : thread.isLoading ? (
            <div className="p-4">
              <LoadingState rows={3} />
            </div>
          ) : thread.isError ? (
            <div className="p-4">
              <ErrorState
                title="Não conseguimos carregar esta conversa agora."
                onRetry={() => void thread.refetch()}
              />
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
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setToDelete(selected)}
                      disabled={send.isPending}
                      aria-label="Excluir simulação"
                    >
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
                    disabled={send.isPending}
                    onClick={async () => {
                      try {
                        await changeMode({
                          data: {
                            organizationId: organizationId!,
                            conversationId: selected,
                            mode: conversation?.mode === "ai" ? "human" : "ai",
                          },
                        });
                        await refreshThread();
                      } catch (modeError) {
                        toast.error(
                          modeError instanceof Error
                            ? modeError.message
                            : "Não conseguimos alterar o atendimento. Tente novamente.",
                        );
                      }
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
                        const product = productsQuery.data?.find(
                          (p) => p.id === event.target.value,
                        );
                        if (product)
                          setSaleAmount(
                            String(
                              (product.promo_price_cents ?? product.price_cents) / 100,
                            ).replace(".", ","),
                          );
                      }}
                      className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                    >
                      <option value="">Sem produto específico</option>
                      {(productsQuery.data ?? []).map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs">
                    <span className="mb-1 block text-muted-foreground">Valor (R$)</span>
                    <Input
                      value={saleAmount}
                      onChange={(event) => setSaleAmount(event.target.value)}
                      placeholder="199,90"
                      className="h-9 w-32"
                    />
                  </label>
                  <Button type="submit" size="sm" disabled={sale.isPending}>
                    {sale.isPending ? "Salvando…" : "Confirmar venda"}
                  </Button>
                  <p className="w-full text-xs text-muted-foreground">
                    Registre só vendas confirmadas (pagamento recebido). Se a IA estiver atendendo,
                    a venda conta como do Vendedor IA.
                  </p>
                </form>
              ) : null}
              {notice ? <p className="px-4 pt-2 text-sm text-success">{notice}</p> : null}

              <ul
                ref={messageList}
                aria-label="Mensagens da conversa"
                className="max-h-[60dvh] min-h-64 flex-1 space-y-3 overflow-y-auto overflow-x-hidden p-4"
                data-testid="conversation-messages"
              >
                {(thread.data?.messages ?? []).map((item) => {
                  const fromCustomer = item.author === "customer";
                  const hasMedia = Boolean(item.media_path || item.signed_media_url);
                  const showMedia =
                    hasMedia || (item.message_type === "audio" && Boolean(item.transcription));
                  const text = visibleMessageText({
                    content: item.content,
                    hasMedia,
                    transcription: item.transcription,
                  });
                  return (
                    <li
                      key={item.id}
                      data-testid={`message-${item.author}`}
                      className={cn("flex", fromCustomer ? "justify-start" : "justify-end")}
                    >
                      <div
                        className={cn(
                          "min-w-0 max-w-[85%] rounded-2xl px-3 py-2 text-sm sm:max-w-[75%]",
                          hasMedia && "w-72 sm:w-80",
                          fromCustomer
                            ? "bg-muted text-foreground"
                            : "bg-primary text-primary-foreground",
                        )}
                      >
                        {showMedia ? (
                          <MessageMedia
                            type={item.message_type}
                            url={item.signed_media_url}
                            mediaPath={item.media_path}
                            mimeType={item.media_mime_type}
                            sizeBytes={item.media_size_bytes}
                            transcription={item.transcription}
                            fromCustomer={fromCustomer}
                          />
                        ) : null}
                        {text ? <p className="whitespace-pre-wrap break-words">{text}</p> : null}
                        {item.created_at ? (
                          <p
                            className={cn(
                              "mt-1 text-right text-[10px]",
                              fromCustomer ? "text-muted-foreground" : "text-primary-foreground/70",
                            )}
                          >
                            {formatTime(item.created_at)}
                            {!fromCustomer ? " · ✓" : ""}
                          </p>
                        ) : null}
                        {item.processing_status === "failed" ? (
                          <p className="mt-1 text-xs opacity-80">
                            Não conseguimos processar esta mensagem.
                          </p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
                {processing ? (
                  <li className="flex justify-end" data-testid="seller-typing">
                    <div
                      role="status"
                      className="flex max-w-[85%] items-center gap-2 rounded-2xl border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground sm:max-w-[75%]"
                    >
                      <Loader2 className="size-4 shrink-0 motion-safe:animate-spin" aria-hidden />
                      <span>{processingLabel(processing)}</span>
                    </div>
                  </li>
                ) : null}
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
                    if (message.trim() && !send.isPending) send.mutate({ message });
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
        title={
          toDelete === "all" ? "Excluir todas as simulações?" : "Excluir conversa de simulação?"
        }
        description="As mensagens e os arquivos enviados no teste serão apagados. Esta ação não poderá ser desfeita. Conversas reais do WhatsApp não são afetadas."
        confirmLabel="Excluir"
        destructive
        pending={removal.isPending}
        onConfirm={() => toDelete && removal.mutate(toDelete)}
      />
    </div>
  );
}
