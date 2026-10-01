import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { Switch } from "@/components/ui/switch";
import { getNotificationPreferences, setNotificationPreference } from "@/lib/notifications.functions";

export function NotificationPreferences({ scope }: { scope: "admin" | "client" }) {
  const queryClient = useQueryClient();
  const fetchPrefs = useServerFn(getNotificationPreferences);
  const save = useServerFn(setNotificationPreference);
  const key = ["notification-prefs", scope];

  const prefs = useQuery({ queryKey: key, queryFn: () => fetchPrefs({ data: { scope } }) });
  const toggle = useMutation({
    mutationFn: (input: { eventType: string; enabled: boolean }) => save({ data: { scope, ...input } }),
    onMutate: (input) => {
      queryClient.setQueryData(key, (old: typeof prefs.data) =>
        old?.map((item) => (item.type === input.eventType ? { ...item, enabled: input.enabled } : item)),
      );
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  });

  if (prefs.isLoading) return <p className="text-sm text-muted-foreground">Carregando preferências…</p>;
  if (prefs.isError) return <p className="text-sm text-destructive">Não conseguimos carregar suas preferências.</p>;

  return (
    <div>
      <p className="mb-3 text-xs text-muted-foreground">
        Por enquanto as notificações aparecem no sino do painel. E-mail, WhatsApp e push serão liberados em breve.
      </p>
      <ul className="divide-y divide-border">
        {prefs.data!.map((item) => (
          <li key={item.type} className="flex items-center justify-between gap-3 py-2.5">
            <label htmlFor={`pref-${item.type}`} className="text-sm">
              {item.label}
            </label>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{item.enabled ? "Ativado" : "Desativado"}</span>
              <Switch
                id={`pref-${item.type}`}
                checked={item.enabled}
                onCheckedChange={(enabled) => toggle.mutate({ eventType: item.type, enabled })}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
