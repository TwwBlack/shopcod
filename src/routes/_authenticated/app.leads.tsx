import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Users } from "lucide-react";
import { useState } from "react";

import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWorkspace } from "@/hooks/use-workspace";
import { deleteLeads, listLeadConversations, listLeads, saveLead } from "@/lib/leads.functions";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { toast } from "sonner";
import { uploadMedia } from "@/lib/media.functions";

export const Route = createFileRoute("/_authenticated/app/leads")({
  head: () => ({ meta: [
    { title: "Leads — Vendra" },
    { name: "description", content: "Organize os contatos e oportunidades de venda da sua empresa na Vendra." },
    { property: "og:title", content: "Leads — Vendra" },
    { property: "og:description", content: "Organize os contatos e oportunidades de venda da sua empresa na Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: LeadsPage,
});

const statuses = [
  { value: "novo", label: "Novo" },
  { value: "em_atendimento", label: "Em atendimento" },
  { value: "interessado", label: "Interessado" },
  { value: "quente", label: "Quente" },
  { value: "aguardando_pagamento", label: "Aguardando pagamento" },
  { value: "cliente", label: "Cliente" },
  { value: "perdido", label: "Perdido" },
] as const;

type LeadRow = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  status: string;
  tags: string[];
  notes: string | null;
  avatar_url: string | null;
  created_at: string;
};

function LeadsPage() {
  const { data: workspace } = useWorkspace();
  const organizationId = workspace?.organization?.id;
  const queryClient = useQueryClient();

  const fetchLeads = useServerFn(listLeads);
  const fetchConversations = useServerFn(listLeadConversations);
  const persist = useServerFn(saveLead);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", status: "novo" });
  const [selectedLead, setSelectedLead] = useState<LeadRow | null>(null);
  const upload = useServerFn(uploadMedia);
  const removeLeads = useServerFn(deleteLeads);
  const [selected, setSelected] = useState<string[]>([]);
  const [deleteIds, setDeleteIds] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);

  const leads = useQuery({
    queryKey: ["leads", organizationId],
    enabled: Boolean(organizationId),
    queryFn: () => fetchLeads({ data: { organizationId: organizationId! } }),
  });
  const profileConversations = useQuery({
    queryKey: ["lead-conversations", organizationId, selectedLead?.id],
    enabled: Boolean(organizationId && selectedLead?.id),
    queryFn: () => fetchConversations({ data: { organizationId: organizationId!, leadId: selectedLead!.id } }),
  });

  const save = useMutation({
    mutationFn: () =>
      persist({
        data: {
          organizationId: organizationId!,
          name: form.name,
          phone: form.phone || null,
          email: null,
          status: form.status as "novo",
          tags: [],
          notes: null,
        },
      }),
    onSuccess: () => {
      setOpen(false);
      setForm({ name: "", phone: "", status: "novo" });
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace"] });
    },
  });

  const updateStatus = useMutation({
    mutationFn: (input: LeadRow & { nextStatus: string }) =>
      persist({
        data: {
          id: input.id,
          organizationId: organizationId!,
          name: input.name,
          phone: input.phone,
          email: input.email,
          status: input.nextStatus as "novo",
          tags: input.tags,
          notes: input.notes,
          avatar_url: input.avatar_url,
        },
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["leads"] }),
  });

  return (
    <div>
      <PageHeader
        title="Leads"
        description="Organize quem falou com seu vendedor e em que etapa a pessoa está."
        action={<Button onClick={() => setOpen(true)}>Adicionar lead</Button>}
      />

      {leads.isLoading ? (
        <LoadingState />
      ) : leads.isError ? (
        <ErrorState title="Não conseguimos carregar seus leads." onRetry={() => void leads.refetch()} />
      ) : !leads.data?.length ? (
        <EmptyState
          icon={<Users className="size-8" aria-hidden />}
          title="Nenhum lead ainda."
          description="Cada pessoa atendida pelo seu vendedor vira um lead aqui, com etapa e histórico."
          action={<Button onClick={() => setOpen(true)}>Adicionar lead</Button>}
        />
      ) : (
        <>
        {selected.length ? (
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">{selected.length} selecionado(s)</span>
            <Button size="sm" variant="destructive" onClick={() => setDeleteIds(selected)}>
              Excluir selecionados
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected([])}>
              Limpar seleção
            </Button>
          </div>
        ) : null}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {statuses.map((status) => {
            const items = leads.data.filter((lead) => lead.status === status.value);
            if (!items.length) return null;
            return (
              <section key={status.value} className="rounded-xl border border-border bg-card p-4">
                <h2 className="text-sm font-semibold text-foreground">
                  {status.label}{" "}
                  <span className="text-muted-foreground">({items.length})</span>
                </h2>
                <ul className="mt-3 space-y-2">
                  {items.map((lead) => (
                    <li key={lead.id} className="rounded-lg border border-border p-3">
                      <div className="flex items-start justify-between gap-2">
                        <label className="flex items-center gap-2 text-sm font-medium">
                          <input
                            type="checkbox"
                            aria-label={`Selecionar ${lead.name}`}
                            className="size-4 accent-primary"
                            checked={selected.includes(lead.id)}
                            onChange={(event) =>
                              setSelected((prev) =>
                                event.target.checked ? [...prev, lead.id] : prev.filter((id) => id !== lead.id),
                              )
                            }
                          />
                          {lead.name}
                        </label>
                        <button type="button" className="text-xs text-destructive" onClick={() => setDeleteIds([lead.id])}>
                          Excluir
                        </button>
                      </div>
                      <button type="button" className="mt-2 text-xs text-primary" onClick={() => setSelectedLead(lead)}>Ver perfil do cliente</button>
                      {lead.phone ? (
                        <p className="text-xs text-muted-foreground">{lead.phone}</p>
                      ) : null}
                      <Select
                        value={lead.status}
                        onValueChange={(value) =>
                          updateStatus.mutate({ ...lead, nextStatus: value })
                        }
                      >
                        <SelectTrigger className="mt-2 h-8 text-xs" aria-label="Mudar etapa">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {statuses.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteIds)}
        onOpenChange={(value) => !value && setDeleteIds(null)}
        destructive
        pending={deleting}
        title={deleteIds && deleteIds.length > 1 ? `Excluir ${deleteIds.length} leads?` : "Excluir este lead?"}
        description={
          <div className="space-y-2">
            <p>O lead deixará de aparecer no seu CRM. Conversas e registros associados serão tratados conforme as regras de retenção da plataforma.</p>
            <p>As conversas e as vendas ligadas a ele continuam guardadas no histórico, apenas sem o vínculo com o lead.</p>
          </div>
        }
        confirmLabel="Excluir lead"
        onConfirm={async () => {
          if (!deleteIds) return;
          setDeleting(true);
          try {
            await removeLeads({ data: { organizationId: organizationId!, ids: deleteIds } });
            toast.success(deleteIds.length > 1 ? "Leads excluídos." : "Lead excluído.");
            setSelected((prev) => prev.filter((id) => !deleteIds.includes(id)));
            setDeleteIds(null);
            void queryClient.invalidateQueries({ queryKey: ["leads"] });
            void queryClient.invalidateQueries({ queryKey: ["workspace"] });
          } catch {
            toast.error("Não conseguimos excluir. Tente novamente.");
          } finally {
            setDeleting(false);
          }
        }}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar lead</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="leadName">Nome</Label>
              <Input
                id="leadName"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="leadPhone">Telefone (opcional)</Label>
              <Input
                id="leadPhone"
                value={form.phone}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={() => save.mutate()} disabled={form.name.trim().length < 2}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(selectedLead)} onOpenChange={(value) => !value && setSelectedLead(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Perfil do cliente</DialogTitle></DialogHeader>
          {selectedLead ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                {selectedLead.avatar_url ? <img src={selectedLead.avatar_url} alt="" className="size-16 rounded-full object-cover" /> : <div className="grid size-16 place-items-center rounded-full bg-muted text-lg">{selectedLead.name.slice(0, 1)}</div>}
                <div><p className="font-medium">{selectedLead.name}</p><p className="text-sm text-muted-foreground">{selectedLead.phone ?? "Telefone não informado"}</p><p className="text-xs text-muted-foreground">Cadastro: {new Date(selectedLead.created_at).toLocaleDateString("pt-BR")}</p></div>
              </div>
              <div className="grid gap-2 text-sm"><p><strong>Status:</strong> {statuses.find((item) => item.value === selectedLead.status)?.label}</p><p><strong>Tags:</strong> {selectedLead.tags?.length ? selectedLead.tags.join(", ") : "Nenhuma"}</p><p><strong>Observações:</strong> {selectedLead.notes ?? "Nenhuma"}</p></div>
              <div><p className="text-sm font-medium">Conversas relacionadas</p><ul className="mt-2 space-y-2 text-sm text-muted-foreground">{(profileConversations.data ?? []).map((conversation) => <li key={conversation.id} className="rounded border border-border p-2">{conversation.title ?? "Conversa"} · {conversation.mode} · {new Date(conversation.last_message_at).toLocaleDateString("pt-BR")}</li>)}{!profileConversations.data?.length ? <li>Nenhuma conversa encontrada.</li> : null}</ul></div>
              <Input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = async () => { await upload({ data: { organizationId: organizationId!, entity: "lead", entityId: selectedLead.id, dataUrl: String(reader.result) } }); setSelectedLead({ ...selectedLead, avatar_url: String(reader.result) }); void queryClient.invalidateQueries({ queryKey: ["leads"] }); }; reader.readAsDataURL(file); }} />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
