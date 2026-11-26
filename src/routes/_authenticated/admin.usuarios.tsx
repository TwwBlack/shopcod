import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { UserProfileAvatar } from "@/components/app/user-profile-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PlanGrantsPanel } from "@/components/admin/plan-grants-panel";
import { deleteAdminUser, getAdminUser, listAdminUsers, runAdminAction } from "@/lib/admin-panel.functions";
import { formatDate, formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/usuarios")({
  head: () => ({
    meta: [
      { title: "Usuários — Administração Vendra" },
      { name: "description", content: "Consulte perfis, empresas e assinaturas dos usuários da Vendra." },
      { property: "og:title", content: "Usuários — Administração Vendra" },
      { property: "og:description", content: "Consulte perfis, empresas e assinaturas dos usuários da Vendra." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminUsers,
});

const statusFilters = [
  { value: "", label: "Todos" },
  { value: "trial", label: "Em teste" },
  { value: "active", label: "Ativos" },
  { value: "expired", label: "Expirados" },
  { value: "canceled", label: "Cancelados" },
  { value: "blocked", label: "Bloqueados" },
];

const statusLabels: Record<string, string> = {
  trial: "Em teste",
  active: "Ativo",
  payment_pending: "Pagamento pendente",
  past_due: "Em atraso",
  canceled: "Cancelado",
  expired: "Expirado",
  suspended: "Suspenso",
};

type PendingAction = {
  organizationId: string;
  action: "block" | "unblock" | "extend_trial" | "end_trial" | "set_plan";
  title: string;
  description: string;
  planCode?: string;
  days?: number;
};

function AdminUsers() {
  const fetchUsers = useServerFn(listAdminUsers);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [openUser, setOpenUser] = useState<string | null>(null);

  const users = useQuery({
    queryKey: ["admin-users", term, status, page],
    retry: false,
    refetchInterval: 240_000,
    queryFn: () =>
      fetchUsers({
        data: { search: term || undefined, status: status || undefined, page, pageSize: 20 },
      }),
  });

  const totalPages = users.data ? Math.max(1, Math.ceil(users.data.total / users.data.pageSize)) : 1;

  return (
    <div>
      <PageHeader
        title="Usuários"
        description="Todas as contas cadastradas, com plano, situação e último acesso."
      />

      <form
        className="mb-4 flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setTerm(search.trim());
        }}
      >
        <Input
          className="w-full max-w-xs"
          placeholder="Buscar por nome ou e-mail"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Button type="submit" size="sm" variant="outline">
          Buscar
        </Button>
        <div className="flex flex-wrap gap-1">
          {statusFilters.map((item) => (
            <Button
              key={item.value}
              type="button"
              size="sm"
              variant={status === item.value ? "default" : "outline"}
              onClick={() => {
                setPage(1);
                setStatus(item.value);
              }}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </form>

      {users.isLoading ? <LoadingState rows={4} /> : null}
      {users.isError ? <ErrorState title="Não conseguimos carregar os usuários." /> : null}

      {users.data ? (
        users.data.rows.length ? (
          <>
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Nome</th>
                    <th className="px-3 py-2">E-mail</th>
                    <th className="px-3 py-2">Empresa</th>
                    <th className="px-3 py-2">Plano</th>
                    <th className="px-3 py-2">Conta</th>
                    <th className="px-3 py-2">Assinatura</th>
                    <th className="px-3 py-2">Cadastro</th>
                    <th className="px-3 py-2">Último acesso</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {users.data.rows.map((user) => (
                    <tr key={user.id}>
                      <td className="px-3 py-2 font-medium">
                        <div className="flex min-w-44 items-center gap-3">
                          <UserProfileAvatar name={user.name} email={user.email} url={user.avatarUrl} />
                          <div className="min-w-0 break-words">
                            {user.name || "Sem nome"}
                            {user.role === "admin" ? (
                              <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                                Administrador
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">{user.email ?? "—"}</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {user.organizationName ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">{user.plan ?? "—"}</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {user.blocked ? "Bloqueada" : "Sem bloqueio"}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {user.status ? (statusLabels[user.status] ?? user.status) : "Sem assinatura"}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">{formatDate(user.createdAt)}</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Nunca entrou"}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button size="sm" variant="ghost" onClick={() => setOpenUser(user.id)}>
                          Ver detalhes
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
              <span>
                {users.data.total} conta(s) · página {page} de {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                >
                  Anterior
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Próxima
                </Button>
              </div>
            </div>
          </>
        ) : (
          <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            Nenhuma conta encontrada com esses filtros.
          </p>
        )
      ) : null}

      <UserDetailDialog userId={openUser} onClose={() => setOpenUser(null)} />
    </div>
  );
}

function UserDetailDialog({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const fetchUser = useServerFn(getAdminUser);
  const doAction = useServerFn(runAdminAction);
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [reason, setReason] = useState("");
  const [running, setRunning] = useState(false);
  const removeUser = useServerFn(deleteAdminUser);
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);
  const [typed, setTyped] = useState("");

  async function confirmDelete() {
    if (!userId) return;
    setRunning(true);
    try {
      await removeUser({ data: { userId, confirmation: "EXCLUIR" } });
      toast.success("Usuário excluído.");
      setDeleteStep(0);
      setTyped("");
      onClose();
      queryClient.removeQueries({ queryKey: ["admin-user", userId] });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-metrics"] }),
      ]);
    } catch (error) {
      toast.error((error as Error).message || "Não conseguimos excluir o usuário.");
    } finally {
      setRunning(false);
    }
  }

  const detail = useQuery({
    queryKey: ["admin-user", userId],
    enabled: Boolean(userId),
    retry: false,
    refetchInterval: 240_000,
    queryFn: () => {
      if (!userId) throw new Error("Selecione uma conta.");
      return fetchUser({ data: { userId } });
    },
  });

  async function confirm() {
    if (!pending) return;
    setRunning(true);
    try {
      await doAction({
        data: {
          organizationId: pending.organizationId,
          action: pending.action,
          ...(reason.trim() ? { reason: reason.trim() } : {}),
          ...(pending.days ? { days: pending.days } : {}),
          ...(pending.planCode ? { planCode: pending.planCode } : {}),
        },
      });
      toast.success("Ação aplicada.");
      setPending(null);
      setReason("");
      await Promise.all([
        detail.refetch(),
        queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-metrics"] }),
      ]);
    } catch {
      toast.error("Não conseguimos aplicar esta ação.");
    } finally {
      setRunning(false);
    }
  }

  const data = detail.data;
  const org = data?.organization ?? null;

  return (
    <>
      <Dialog open={Boolean(userId)} onOpenChange={(open) => (!open ? onClose() : undefined)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Detalhes da conta</DialogTitle>
            <DialogDescription>
              Informações de cadastro, assinatura e histórico de pagamento. Senhas nunca são exibidas.
            </DialogDescription>
          </DialogHeader>
          {data && !data.roles.includes("admin") ? (
            <div className="flex justify-end">
              <Button size="sm" variant="destructive" onClick={() => setDeleteStep(1)}>
                Excluir usuário
              </Button>
            </div>
          ) : data ? (
            <p className="text-xs text-muted-foreground">Contas de administrador não podem ser excluídas.</p>
          ) : null}

          {detail.isLoading ? <LoadingState rows={3} /> : null}
          {detail.isError ? <ErrorState title="Não conseguimos carregar esta conta." /> : null}

          {data ? (
            <div className="space-y-5 text-sm">
              <div className="flex items-center gap-4">
                <UserProfileAvatar name={data.profile.full_name} email={data.profile.email} url={data.profile.avatar_url} className="size-16 text-xl" />
                <div className="min-w-0 break-words">
                  <p className="font-semibold">{data.profile.full_name || "Sem nome"}</p>
                  <p className="text-muted-foreground">{data.profile.email ?? "—"}</p>
                </div>
              </div>
              <section className="grid gap-2 sm:grid-cols-2">
                <Field label="Nome" value={data.profile.full_name ?? "—"} />
                <Field label="E-mail" value={data.profile.email ?? "—"} />
                <Field label="Cadastro" value={formatDateTime(data.profile.created_at)} />
                <Field
                  label="Último acesso"
                  value={
                    data.profile.last_login_at
                      ? formatDateTime(data.profile.last_login_at)
                      : "Nunca entrou"
                  }
                />
                <Field label="Empresa" value={org?.name ?? "—"} />
                <Field label="Função na plataforma" value={data.roles.join(", ") || "user"} />
              </section>

              <section className="rounded-lg border border-border p-3">
                <h3 className="text-sm font-semibold">Assinatura</h3>
                {data.subscription ? (
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <Field label="Plano" value={data.subscription.plan_code} />
                    <Field
                      label="Situação"
                      value={statusLabels[data.subscription.status] ?? data.subscription.status}
                    />
                    <Field
                      label="Teste começou"
                      value={formatDate(data.subscription.trial_started_at)}
                    />
                    <Field label="Teste termina" value={formatDate(data.subscription.trial_ends_at)} />
                    <Field
                      label="Próxima cobrança"
                      value={formatDate(data.subscription.current_period_end)}
                    />
                    <Field
                      label="Bloqueio"
                      value={
                        org?.blocked_at
                          ? `Bloqueado em ${formatDate(org.blocked_at)}${org.blocked_reason ? ` — ${org.blocked_reason}` : ""}`
                          : "Sem bloqueio"
                      }
                    />
                  </div>
                ) : (
                  <p className="mt-2 text-muted-foreground">Esta conta ainda não tem assinatura.</p>
                )}
              </section>

              <section className="rounded-lg border border-border p-3">
                <h3 className="text-sm font-semibold">Histórico de pagamento</h3>
                <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                  {data.events.length ? (
                    data.events.map((event) => (
                      <li key={event.id}>
                        {formatDateTime(event.created_at)} · {event.event_type} · {event.status}
                        {event.error ? ` · ${event.error}` : ""}
                      </li>
                    ))
                  ) : (
                    <li>Nenhum evento de pagamento registrado.</li>
                  )}
                </ul>
              </section>

              {org ? (
                <section className="rounded-lg border border-border p-3">
                  <h3 className="text-sm font-semibold">Ações administrativas</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Alterar o plano aqui muda apenas o acesso dentro do sistema. Não gera nem
                    confirma nenhum pagamento na Cakto.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant={org.blocked_at ? "default" : "destructive"}
                      onClick={() =>
                        setPending({
                          organizationId: org.id,
                          action: org.blocked_at ? "unblock" : "block",
                          title: org.blocked_at ? "Desbloquear acesso?" : "Bloquear acesso?",
                          description: org.blocked_at
                            ? "A empresa volta a acessar o sistema imediatamente."
                            : "A empresa perde o acesso ao sistema até ser desbloqueada.",
                        })
                      }
                    >
                      {org.blocked_at ? "Desbloquear conta" : "Bloquear conta"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setPending({
                          organizationId: org.id,
                          action: "extend_trial",
                          days: 7,
                          title: "Estender o teste em 7 dias?",
                          description: "A data final do teste grátis será adiada em 7 dias.",
                        })
                      }
                    >
                      Estender teste (7 dias)
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setPending({
                          organizationId: org.id,
                          action: "end_trial",
                          title: "Encerrar o teste agora?",
                          description:
                            "A empresa perde o acesso às funções pagas e verá a tela de assinatura.",
                        })
                      }
                    >
                      Encerrar teste
                    </Button>
                    {["start", "pro", "scale"].map((code) => (
                      <Button
                        key={code}
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setPending({
                            organizationId: org.id,
                            action: "set_plan",
                            planCode: code,
                            title: `Mudar para o plano ${code}?`,
                            description:
                              "Muda apenas o plano registrado no sistema. Nenhuma cobrança é criada na Cakto.",
                          })
                        }
                      >
                        Plano {code}
                      </Button>
                    ))}
                  </div>
                </section>
              ) : null}
              {org ? <PlanGrantsPanel organizationId={org.id} /> : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(pending)} onOpenChange={(open) => (!open ? setPending(null) : undefined)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{pending?.title}</DialogTitle>
            <DialogDescription>{pending?.description}</DialogDescription>
          </DialogHeader>
          <Input
            placeholder="Motivo (opcional, fica registrado)"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              Cancelar
            </Button>
            <Button disabled={running} onClick={() => void confirm()}>
              {running ? "Aplicando…" : "Confirmar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteStep > 0} onOpenChange={(open) => (!open ? (setDeleteStep(0), setTyped("")) : undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{deleteStep === 1 ? "Excluir usuário definitivamente?" : "Confirme a exclusão"}</DialogTitle>
            <DialogDescription>
              {deleteStep === 1
                ? "Esta ação removerá o acesso do usuário e poderá remover os dados associados à conta, conforme a política de retenção da plataforma. Histórico de pagamentos e registros de auditoria são preservados."
                : `Digite EXCLUIR para apagar ${data?.profile.email ?? "este usuário"}. Não há como desfazer.`}
            </DialogDescription>
          </DialogHeader>
          {deleteStep === 2 ? (
            <Input value={typed} onChange={(event) => setTyped(event.target.value)} placeholder="EXCLUIR" aria-label="Digite EXCLUIR" />
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDeleteStep(0); setTyped(""); }}>
              Cancelar
            </Button>
            {deleteStep === 1 ? (
              <Button variant="destructive" onClick={() => setDeleteStep(2)}>Continuar</Button>
            ) : (
              <Button variant="destructive" disabled={running || typed !== "EXCLUIR"} onClick={() => void confirmDelete()}>
                {running ? "Excluindo…" : "Excluir definitivamente"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 break-words">{value}</p>
    </div>
  );
}
