import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { getTicketThread } from "@/lib/support.functions";
import { cn } from "@/lib/utils";

export function TicketThread({ ticketId, staffView = false }: { ticketId: string; staffView?: boolean }) {
  const fetchThread = useServerFn(getTicketThread);
  const q = useQuery({ queryKey: ["ticket-thread", ticketId], queryFn: () => fetchThread({ data: { id: ticketId } }) });
  if (q.isLoading) return <p className="mt-2 text-xs text-muted-foreground">Carregando conversa…</p>;
  if (q.isError) return <p className="mt-2 text-xs text-destructive">Não conseguimos carregar a conversa.</p>;
  const d = q.data;
  if (!d) return null;
  return (
    <div className="mt-3 space-y-2 break-words">
      {d.attachmentUrl ? (
        <a href={d.attachmentUrl} target="_blank" rel="noreferrer" className="inline-block">
          <img src={d.attachmentUrl} alt="Print anexado" className="max-h-40 rounded-md border border-border" />
        </a>
      ) : null}
      {d.messages.map((m) => (
        <div
          key={m.id}
          className={cn(
            "rounded-lg border p-3 text-sm",
            m.is_internal
              ? "border-dashed border-border bg-muted/50"
              : m.from_staff
                ? "border-primary/30 bg-primary/5"
                : "border-border",
          )}
        >
          <p className={cn("text-xs font-medium", m.from_staff && !m.is_internal ? "text-primary" : "text-muted-foreground")}>
            {m.is_internal ? "Nota interna (cliente não vê)" : m.from_staff ? "Equipe Vendra" : staffView ? "Cliente" : "Você"} ·{" "}
            {new Date(m.created_at).toLocaleString("pt-BR")}
          </p>
          <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
        </div>
      ))}
    </div>
  );
}
