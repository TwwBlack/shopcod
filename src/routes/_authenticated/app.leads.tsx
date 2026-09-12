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
import { listLeads, saveLead } from "@/lib/leads.functions";

export const Route = createFileRoute("/_authenticated/app/leads")({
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

function LeadsPage() {
  const { data: workspace } = useWorkspace();
  const organizationId = workspace?.organization?.id;
  const queryClient = useQueryClient();

  const fetchLeads = useServerFn(listLeads);
  const persist = useServerFn(saveLead);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", status: "novo" });

  const leads = useQuery({
    queryKey: ["leads", organizationId],
    enabled: Boolean(organizationId),
    queryFn: () => fetchLeads({ data: { organizationId: organizationId! } }),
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
    mutationFn: (input: { id: string; name: string; status: string }) =>
      persist({
        data: {
          id: input.id,
          organizationId: organizationId!,
          name: input.name,
          phone: null,
          email: null,
          status: input.status as "novo",
          tags: [],
          notes: null,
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
                      <p className="text-sm font-medium">{lead.name}</p>
                      {lead.phone ? (
                        <p className="text-xs text-muted-foreground">{lead.phone}</p>
                      ) : null}
                      <Select
                        value={lead.status}
                        onValueChange={(value) =>
                          updateStatus.mutate({ id: lead.id, name: lead.name, status: value })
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
      )}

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
    </div>
  );
}
