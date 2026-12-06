import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { StarRating } from "@/components/app/star-rating";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TicketThread } from "@/components/app/ticket-thread";
import { FEEDBACK_KINDS, SUPPORT_CATEGORIES, categoryLabel, kindLabel, statusLabel } from "@/lib/support-catalog";
import { createTicket, customerTicketAction, getSupportContact, listMyTickets } from "@/lib/support.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/suporte")({
  head: () => ({ meta: [
    { title: "Ajuda e sugestões — Vendra" },
    { name: "description", content: "Acompanhe seus chamados e envie dúvidas, avaliações ou sugestões à equipe Vendra." },
    { property: "og:title", content: "Ajuda e sugestões — Vendra" },
    { property: "og:description", content: "Acompanhe seus chamados e envie dúvidas, avaliações ou sugestões à equipe Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (search: Record<string, unknown>) => ({
    categoria: typeof search["categoria"] === "string" ? search["categoria"] : undefined,
  }),
  component: SupportPage,
});

function SupportPage() {
  const queryClient = useQueryClient();
  const { categoria } = Route.useSearch();
  const fetchContact = useServerFn(getSupportContact);
  const contact = useQuery({ queryKey: ["support-contact"], queryFn: () => fetchContact() });
  const [category, setCategory] = useState<string>(
    SUPPORT_CATEGORIES.some((c) => c.value === categoria) ? (categoria as string) : "usage",
  );
  const [file, setFile] = useState<File | null>(null);
  const fetchTickets = useServerFn(listMyTickets);
  const send = useServerFn(createTicket);
  const tickets = useQuery({ queryKey: ["my-tickets"], queryFn: () => fetchTickets() });

  const [kind, setKind] = useState<string>("support");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState<number | null>(null);

  const submit = useMutation({
    mutationFn: async () => {
      let attachment: { mime: string; base64: string } | null = null;
      if (file) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("O anexo precisa ser uma imagem PNG, JPG ou WEBP.");
        if (file.size > 3 * 1024 * 1024) throw new Error("O anexo pode ter no máximo 3 MB.");
        const buf = new Uint8Array(await file.arrayBuffer());
        let bin = "";
        for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        attachment = { mime: file.type, base64: btoa(bin) };
      }
      return send({ data: { kind, category: kind === "support" ? category : null, subject, message, rating, attachment } });
    },
    onSuccess: () => {
      toast.success("Mensagem enviada! Nossa equipe vai analisar.");
      setSubject("");
      setMessage("");
      setRating(null);
      setFile(null);
      void queryClient.invalidateQueries({ queryKey: ["my-tickets"] });
    },
    onError: (error) => {
      const raw = (error as Error).message;
      let msg = raw;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) msg = parsed[0]?.message ?? raw;
      } catch {
        /* plain message */
      }
      toast.error(msg);
    },
  });

  const canSend = subject.trim().length >= 3 && message.trim().length >= 10 && (kind !== "review" || rating);

  return (
    <div>
      <PageHeader
        title="Ajuda e sugestões"
        description="Peça ajuda, avalie o Vendra, faça uma reclamação, relate um erro ou sugira melhorias."
      />

      {contact.data && (contact.data.email || contact.data.whatsapp) ? (
        <section className="mb-4 rounded-xl border border-border bg-card p-4 text-sm">
          <p className="font-medium">Outras formas de falar com a gente</p>
          <p className="mt-1 text-muted-foreground">
            {contact.data.email ? <>E-mail: <a className="text-primary underline" href={`mailto:${contact.data.email}`}>{contact.data.email}</a></> : null}
            {contact.data.email && contact.data.whatsapp ? " · " : null}
            {contact.data.whatsapp ? <>WhatsApp: <a className="text-primary underline" target="_blank" rel="noreferrer" href={`https://wa.me/${contact.data.whatsapp.replace(/\D/g, "")}`}>{contact.data.whatsapp}</a></> : null}
            {contact.data.hours ? ` · ${contact.data.hours}` : null}
          </p>
        </section>
      ) : null}

      <section className="rounded-xl border border-border bg-card p-5">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSend) submit.mutate();
          }}
        >
          <div>
            <Label>O que você quer enviar?</Label>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {FEEDBACK_KINDS.map((k) => (
                <button
                  key={k.value}
                  type="button"
                  onClick={() => setKind(k.value)}
                  aria-pressed={kind === k.value}
                  className={cn(
                    "rounded-lg border p-3 text-left transition-colors",
                    kind === k.value ? "border-primary bg-primary/10" : "border-border hover:bg-muted",
                  )}
                >
                  <p className="text-sm font-medium">{k.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{k.hint}</p>
                </button>
              ))}
            </div>
          </div>

          {kind === "support" ? (
            <div>
              <Label htmlFor="ticket-category">Categoria</Label>
              <select
                id="ticket-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              >
                {SUPPORT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
          ) : null}

          {kind === "review" ? (
            <div>
              <Label>Sua nota</Label>
              <div className="mt-2">
                <StarRating value={rating} onChange={setRating} />
              </div>
            </div>
          ) : null}

          <div>
            <Label htmlFor="ticket-subject">Assunto</Label>
            <Input
              id="ticket-subject"
              className="mt-1.5"
              maxLength={120}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Resuma em poucas palavras"
            />
          </div>
          <div>
            <Label htmlFor="ticket-message">Mensagem</Label>
            <Textarea
              id="ticket-message"
              className="mt-1.5 min-h-32"
              maxLength={4000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                kind === "bug"
                  ? "O que você estava fazendo, o que aconteceu e o que esperava que acontecesse?"
                  : "Conte com detalhes"
              }
            />
            <p className="mt-1 text-xs text-muted-foreground">Mínimo de 10 caracteres.</p>
          </div>
          <div>
            <Label htmlFor="ticket-file">Print da tela (opcional)</Label>
            <Input
              id="ticket-file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="mt-1.5"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <p className="mt-1 text-xs text-muted-foreground">PNG, JPG ou WEBP, até 3 MB.</p>
          </div>
          <Button type="submit" disabled={!canSend || submit.isPending}>
            {submit.isPending ? "Enviando…" : "Enviar"}
          </Button>
        </form>
      </section>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Suas mensagens</h2>
      {tickets.isLoading ? (
        <LoadingState rows={2} label="Carregando suas mensagens" />
      ) : tickets.isError ? (
        <ErrorState title="Não conseguimos carregar suas mensagens." onRetry={() => void tickets.refetch()} />
      ) : !tickets.data?.length ? (
        <EmptyState title="Você ainda não enviou nenhuma mensagem." description="Quando enviar, ela aparece aqui com a resposta da equipe." />
      ) : (
        <ul className="space-y-3">
          {tickets.data.map((t) => (
            <MyTicket key={t.id} ticket={t} />
          ))}
        </ul>
      )}
    </div>
  );
}

type MyTicketRow = Awaited<ReturnType<typeof listMyTickets>>[number];

function MyTicket({ ticket: t }: { ticket: MyTicketRow }) {
  const queryClient = useQueryClient();
  const act = useServerFn(customerTicketAction);
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState("");
  const action = useMutation({
    mutationFn: (resolve: boolean) => act({ data: { id: t.id, ...(!resolve ? { reply: reply.trim() } : {}), resolve } }),
    onSuccess: (_d, resolve) => {
      toast.success(resolve ? "Chamado marcado como resolvido." : "Resposta enviada.");
      setReply("");
      void queryClient.invalidateQueries({ queryKey: ["my-tickets"] });
      void queryClient.invalidateQueries({ queryKey: ["ticket-thread", t.id] });
    },
    onError: (e) => toast.error((e as Error).message),
  });
  const finished = t.status === "resolved" || t.status === "closed";
  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{kindLabel(t.kind)}</Badge>
        {categoryLabel(t.category) ? <Badge variant="outline">{categoryLabel(t.category)}</Badge> : null}
        <Badge variant={t.status === "waiting_customer" ? "destructive" : t.status === "resolved" ? "default" : "outline"}>
          {statusLabel(t.status)}
        </Badge>
        <span className="ml-auto text-xs text-muted-foreground">{new Date(t.created_at).toLocaleString("pt-BR")}</span>
      </div>
      <p className="mt-2 font-medium">{t.subject}</p>
      {t.rating ? <div className="mt-1"><StarRating value={t.rating} size="sm" /></div> : null}
      <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{t.message}</p>
      <Button variant="link" size="sm" className="px-0" onClick={() => setOpen(!open)}>
        {open ? "Esconder conversa" : "Ver conversa e responder"}
      </Button>
      {open ? (
        <>
          <TicketThread ticketId={t.id} />
          {t.status !== "closed" ? (
            <div className="mt-3 space-y-2">
              <Textarea value={reply} maxLength={4000} onChange={(e) => setReply(e.target.value)} placeholder="Escreva uma resposta para a equipe" />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={reply.trim().length < 2 || action.isPending} onClick={() => action.mutate(false)}>
                  Enviar resposta
                </Button>
                {!finished ? (
                  <Button size="sm" variant="outline" disabled={action.isPending} onClick={() => action.mutate(true)}>
                    Marcar como resolvido
                  </Button>
                ) : null}
              </div>
            </div>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">Chamado fechado.</p>
          )}
        </>
      ) : null}
    </li>
  );
}
