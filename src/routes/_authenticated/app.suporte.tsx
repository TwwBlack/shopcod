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
import { FEEDBACK_KINDS, kindLabel, statusLabel } from "@/lib/support-catalog";
import { createTicket, listMyTickets } from "@/lib/support.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/suporte")({
  head: () => ({ meta: [{ title: "Ajuda e sugestões — Vendra" }] }),
  component: SupportPage,
});

function SupportPage() {
  const queryClient = useQueryClient();
  const fetchTickets = useServerFn(listMyTickets);
  const send = useServerFn(createTicket);
  const tickets = useQuery({ queryKey: ["my-tickets"], queryFn: () => fetchTickets() });

  const [kind, setKind] = useState<string>("support");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState<number | null>(null);

  const submit = useMutation({
    mutationFn: () => send({ data: { kind, subject, message, rating } }),
    onSuccess: () => {
      toast.success("Mensagem enviada! Nossa equipe vai analisar.");
      setSubject("");
      setMessage("");
      setRating(null);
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
            <li key={t.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{kindLabel(t.kind)}</Badge>
                <Badge variant={t.status === "resolved" ? "default" : "outline"}>{statusLabel(t.status)}</Badge>
                <span className="ml-auto text-xs text-muted-foreground">
                  {new Date(t.created_at).toLocaleString("pt-BR")}
                </span>
              </div>
              <p className="mt-2 font-medium">{t.subject}</p>
              {t.rating ? <div className="mt-1"><StarRating value={t.rating} size="sm" /></div> : null}
              <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{t.message}</p>
              {t.admin_reply ? (
                <div className="mt-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
                  <p className="text-xs font-medium text-primary">Resposta da equipe Vendra</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{t.admin_reply}</p>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
