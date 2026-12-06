import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { EmptyState, ErrorState, LoadingState } from "@/components/app/states";
import { StarRating } from "@/components/app/star-rating";
import { TicketThread } from "@/components/app/ticket-thread";
import { SupportContactForm } from "@/components/admin/support-contact-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FEEDBACK_KINDS, SUPPORT_CATEGORIES, TICKET_STATUSES, categoryLabel, kindLabel, statusLabel } from "@/lib/support-catalog";
import { subscriptionStatusLabels, type SubscriptionStatus } from "@/lib/subscription-state";
import { listAdminTickets, updateTicket } from "@/lib/support.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/suporte")({
  head: () => ({ meta: [
    { title: "Suporte e feedback — Administração Vendra" },
    { name: "description", content: "Acompanhe os pedidos de ajuda e mensagens enviados pelos clientes da Vendra." },
    { property: "og:title", content: "Suporte e feedback — Administração Vendra" },
    { property: "og:description", content: "Acompanhe os pedidos de ajuda e mensagens enviados pelos clientes da Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (search: Record<string, unknown>) => ({
    ticket: typeof search['ticket'] === "string" ? search['ticket'] : undefined,
  }),
  component: AdminSupportPage,
});

type Ticket = Awaited<ReturnType<typeof listAdminTickets>>[number];

function AdminSupportPage() {
  const { ticket: focused } = Route.useSearch();
  const fetchTickets = useServerFn(listAdminTickets);
  const tickets = useQuery({ queryKey: ["admin-tickets"], queryFn: () => fetchTickets() });
  const [kind, setKind] = useState("all");
  const [status, setStatus] = useState("active");
  const [category, setCategory] = useState("all");

  const filtered = useMemo(
    () =>
      (tickets.data ?? []).filter(
        (t) =>
          (kind === "all" || t.kind === kind) &&
          (category === "all" || t.category === category) &&
          (status === "all" || (status === "active" ? ["open", "in_progress", "waiting_customer"].includes(t.status) : t.status === status)),
      ),
    [tickets.data, kind, status, category],
  );

  const reviews = (tickets.data ?? []).filter((t) => t.rating);
  const avg = reviews.length ? reviews.reduce((s, t) => s + (t.rating ?? 0), 0) / reviews.length : null;

  return (
    <div>
      <h1 className="text-2xl font-semibold">Suporte e feedback</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Pedidos de ajuda, avaliações, reclamações, erros e sugestões enviados pelos clientes.
      </p>
      <SupportContactForm />
      {avg !== null ? (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-border bg-card p-4">
          <StarRating value={Math.round(avg)} size="sm" />
          <span className="text-sm">
            Nota média <strong>{avg.toFixed(1)}</strong> em {reviews.length} avaliação{reviews.length > 1 ? "ões" : ""}
          </span>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-2">
        {[{ value: "all", label: "Todos os tipos" }, ...FEEDBACK_KINDS].map((k) => (
          <Chip key={k.value} active={kind === k.value} onClick={() => setKind(k.value)}>
            {k.label}
          </Chip>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {[{ value: "active", label: "Pendentes" }, ...TICKET_STATUSES, { value: "all", label: "Todas" }].map((s) => (
          <Chip key={s.value} active={status === s.value} onClick={() => setStatus(s.value)}>
            {s.label}
          </Chip>
        ))}
      </div>
      <label className="mt-3 block max-w-sm text-sm">Categoria do chamado
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
          <option value="all">Todas as categorias</option>
          {SUPPORT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </label>

      <div className="mt-5">
        {tickets.isLoading ? (
          <LoadingState rows={3} label="Carregando mensagens" />
        ) : tickets.isError ? (
          <ErrorState title="Não conseguimos carregar as mensagens." onRetry={() => void tickets.refetch()} />
        ) : !filtered.length ? (
          <EmptyState title="Nenhuma mensagem aqui." description="Tudo em dia com este filtro." />
        ) : (
          <ul className="space-y-3">
            {filtered.map((t) => (
              <TicketCard key={t.id} ticket={t} highlight={t.id === focused} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        active ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted",
      )}
    >
      {children}
    </Button>
  );
}

function TicketCard({ ticket, highlight }: { ticket: Ticket; highlight: boolean }) {
  const queryClient = useQueryClient();
  const save = useServerFn(updateTicket);
  const [reply, setReply] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [open, setOpen] = useState(highlight);
  const [status, setStatus] = useState(ticket.status);

  const mutation = useMutation({
    mutationFn: () => save({ data: { id: ticket.id, status, ...(reply.trim() ? { reply: reply.trim() } : {}), ...(internalNote.trim() ? { internalNote: internalNote.trim() } : {}) } }),
    onSuccess: () => {
      toast.success("Mensagem atualizada.");
      setReply("");
      setInternalNote("");
      void queryClient.invalidateQueries({ queryKey: ["admin-tickets"] });
      void queryClient.invalidateQueries({ queryKey: ["ticket-thread", ticket.id] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <li className={cn("min-w-0 break-words rounded-lg border bg-card p-4", highlight ? "border-primary" : "border-border")}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{kindLabel(ticket.kind)}</Badge>
        {ticket.category ? <Badge variant="outline">{categoryLabel(ticket.category)}</Badge> : null}
        <Badge variant="outline">{statusLabel(ticket.status)}</Badge>
        <span className="ml-auto text-xs text-muted-foreground">{new Date(ticket.created_at).toLocaleString("pt-BR")}</span>
      </div>
      <p className="mt-2 font-medium">{ticket.subject}</p>
      <p className="text-xs text-muted-foreground">
        {ticket.user_name ?? "Sem nome"} · {ticket.user_email ?? "—"}
        {ticket.organization_name ? ` · ${ticket.organization_name}` : ""}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Plano pago: {ticket.plan_code ?? "Sem plano"} · Assinatura: {ticket.subscription_status ? subscriptionStatusLabels[ticket.subscription_status as SubscriptionStatus] : "Sem assinatura"}
      </p>
      {ticket.rating ? <div className="mt-1"><StarRating value={ticket.rating} size="sm" /></div> : null}
      <p className="mt-2 whitespace-pre-wrap text-sm">{ticket.message}</p>
      <Button variant="link" size="sm" className="px-0" onClick={() => setOpen(!open)}>{open ? "Esconder atendimento" : "Ver conversa e responder"}</Button>
      {open ? <div className="mt-3 space-y-2 border-t border-border pt-3">
        <TicketThread ticketId={ticket.id} staffView />
        <Textarea
          aria-label="Resposta ao cliente"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder="Responder ao cliente (ele recebe um aviso no sino)"
          maxLength={4000}
        />
        <Textarea aria-label="Nota interna" value={internalNote} onChange={(e) => setInternalNote(e.target.value)} placeholder="Nota interna da equipe (não enviada ao cliente)" maxLength={4000} />
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            aria-label="Situação"
          >
            {TICKET_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <Button size="sm" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending ? "Salvando…" : "Salvar"}
          </Button>
        </div>
      </div> : null}
    </li>
  );
}
