import { createFileRoute } from "@tanstack/react-router";

import { NotificationPreferences } from "@/components/app/notification-preferences";

export const Route = createFileRoute("/_authenticated/admin/notificacoes")({
  head: () => ({ meta: [
    { title: "Notificações — Administração Vendra" },
    { name: "description", content: "Gerencie seus avisos sobre os eventos da plataforma Vendra." },
    { property: "og:title", content: "Notificações — Administração Vendra" },
    { property: "og:description", content: "Gerencie seus avisos sobre os eventos da plataforma Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminNotificationsPage,
});

function AdminNotificationsPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Notificações</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Escolha quais eventos da plataforma você quer receber. Vale só para a sua conta.
      </p>
      <section className="mt-6 rounded-xl border border-border bg-card p-5">
        <NotificationPreferences scope="admin" />
      </section>
    </div>
  );
}
