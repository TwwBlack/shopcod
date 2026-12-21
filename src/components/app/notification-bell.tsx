import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Check, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { relativeTime } from "@/lib/format";
import {
  deleteNotifications,
  listMyNotifications,
  markNotificationsRead,
} from "@/lib/notifications.functions";
import { cn } from "@/lib/utils";

export function NotificationBell({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fetchList = useServerFn(listMyNotifications);
  const markRead = useServerFn(markNotificationsRead);
  const remove = useServerFn(deleteNotifications);

  const query = useQuery({
    queryKey: ["notifications"],
    queryFn: () => fetchList(),
    refetchInterval: 30000,
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["notifications"] });

  const read = useMutation({
    mutationFn: (ids?: string[]) => markRead({ data: { ids } }),
    onSuccess: refresh,
  });
  const clear = useMutation({
    mutationFn: (input: { ids?: string[]; readOnly?: boolean }) => remove({ data: input }),
    onSuccess: refresh,
  });

  const unread = query.data?.unread ?? 0;
  const items = query.data?.items ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("relative", className)}
          aria-label={unread ? `Notificações, ${unread} não lidas` : "Notificações"}
        >
          <Bell className="size-5" aria-hidden />
          {unread ? (
            <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,360px)] p-0">
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
          <p className="text-sm font-semibold">Notificações</p>
          <div className="flex gap-1">
            <Button
              size="sm"
              variant="ghost"
              loading={read.isPending}
              loadingText="Marcando…"
              disabled={!unread}
              onClick={() => read.mutate(undefined)}
            >
              Marcar todas como lidas
            </Button>
          </div>
        </div>
        <ul className="max-h-96 overflow-y-auto">
          {query.isLoading ? (
            <li className="p-4 text-sm text-muted-foreground">Carregando…</li>
          ) : !items.length ? (
            <li className="p-6 text-center text-sm text-muted-foreground">
              Nenhuma notificação por aqui.
            </li>
          ) : (
            items.map((item) => (
              <li
                key={item.id}
                className={cn(
                  "group border-b border-border last:border-0",
                  !item.read_at && "bg-primary/5",
                )}
              >
                <div className="flex gap-2 px-3 py-2.5">
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => {
                      if (!item.read_at) read.mutate([item.id]);
                      if (item.link) {
                        setOpen(false);
                        navigate({ to: item.link });
                      }
                    }}
                  >
                    <p className="flex items-center gap-2 text-sm font-medium">
                      {!item.read_at ? (
                        <span
                          className="size-2 shrink-0 rounded-full bg-primary"
                          aria-label="Não lida"
                        />
                      ) : null}
                      <span className="truncate">{item.title}</span>
                    </p>
                    {item.message ? (
                      <p className="mt-0.5 text-xs text-muted-foreground">{item.message}</p>
                    ) : null}
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {relativeTime(item.created_at)}
                    </p>
                  </button>
                  <div className="flex shrink-0 flex-col gap-1">
                    {!item.read_at ? (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7"
                        aria-label="Marcar como lida"
                        onClick={() => read.mutate([item.id])}
                      >
                        <Check className="size-3.5" aria-hidden />
                      </Button>
                    ) : null}
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      aria-label="Excluir notificação"
                      onClick={() => clear.mutate({ ids: [item.id] })}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </Button>
                  </div>
                </div>
              </li>
            ))
          )}
        </ul>
        {items.some((item) => item.read_at) ? (
          <div className="border-t border-border p-2 text-right">
            <Button size="sm" variant="ghost" onClick={() => clear.mutate({ readOnly: true })}>
              Limpar lidas
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
