import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listPlanGrants, revokePlanGrant, savePlanGrant } from "@/lib/admin-panel.functions";
import { formatDateTime } from "@/lib/format";
import { LIMIT_ORDER, limitName } from "@/lib/plan-catalog";

const PLANS = [
  { code: "start", label: "Start" },
  { code: "pro", label: "Pro" },
  { code: "scale", label: "Scale" },
];

function toLocal(d: Date) {
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

type Form = { grantId?: string; planCode: string; startsAt: string; endsAt: string; reason: string; customLimits?: Record<string, number> };

export function PlanGrantsPanel({ organizationId }: { organizationId: string }) {
  const qc = useQueryClient();
  const list = useServerFn(listPlanGrants);
  const save = useServerFn(savePlanGrant);
  const revoke = useServerFn(revokePlanGrant);
  const key = ["admin", "plan-grants", organizationId];
  const q = useQuery({ queryKey: key, queryFn: () => list({ data: { organizationId } }) });
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null);

  function newForm() {
    const now = new Date();
    setForm({ planCode: "pro", startsAt: toLocal(now), endsAt: toLocal(new Date(now.getTime() + 30 * 86400000)), reason: "" });
  }

  async function submit() {
    if (!form) return;
    setBusy(true);
    try {
      await save({
        data: {
          organizationId,
          ...(form.grantId ? { grantId: form.grantId } : {}),
          planCode: form.planCode,
          startsAt: new Date(form.startsAt).toISOString(),
          endsAt: new Date(form.endsAt).toISOString(),
          reason: form.reason,
          ...(form.customLimits ? { customLimits: form.customLimits } : {}),
        },
      });
      toast.success(form.grantId ? "Acesso de cortesia atualizado." : "Acesso de cortesia liberado.");
      setForm(null);
      await qc.invalidateQueries({ queryKey: key });
      await qc.invalidateQueries({ queryKey: ["admin"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não conseguimos salvar.");
    } finally {
      setBusy(false);
    }
  }

  async function doRevoke(id: string) {
    setBusy(true);
    try {
      await revoke({ data: { organizationId, grantId: id } });
      toast.success("Acesso de cortesia encerrado.");
      setConfirmRevoke(null);
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não conseguimos encerrar.");
    } finally {
      setBusy(false);
    }
  }

  const now = Date.now();
  return (
    <section className="rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Acesso de cortesia</h3>
        {!form ? <Button size="sm" onClick={newForm}>Liberar acesso</Button> : null}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Libera um plano sem pagamento. Fica separado da assinatura da Cakto e não cria cobrança.
      </p>

      {form ? (
        <div className="mt-3 grid gap-2 rounded-md bg-muted/40 p-3 sm:grid-cols-2">
          <label className="text-xs">
            Plano
            <select
              className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              value={form.planCode}
              onChange={(e) => setForm({ ...form, planCode: e.target.value })}
            >
              {PLANS.map((p) => <option key={p.code} value={p.code}>{p.label}</option>)}
            </select>
          </label>
          <div className="text-xs">
            Duração rápida
            <div className="mt-1 flex flex-wrap gap-1">
              {[7, 30, 90, 365].map((d) => (
                <Button key={d} type="button" size="sm" variant="outline"
                  onClick={() => setForm({ ...form, endsAt: toLocal(new Date(new Date(form.startsAt).getTime() + d * 86400000)) })}>
                  {d} dias
                </Button>
              ))}
            </div>
          </div>
          <label className="text-xs">
            Início
            <Input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
          </label>
          <label className="text-xs">
            Término
            <Input type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
          </label>
          <label className="text-xs sm:col-span-2">
            Motivo (obrigatório)
            <Input value={form.reason} maxLength={300} placeholder="Ex.: parceria, compensação por falha"
              onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          </label>
          <details className="sm:col-span-2">
            <summary className="cursor-pointer text-xs font-medium">Limites personalizados</summary>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {LIMIT_ORDER.map((key) => <label key={key} className="text-xs">{limitName(key)}
                <Input type="number" min={0} max={1000000} step={1} placeholder="Usar limite do plano" value={form.customLimits?.[key] ?? ""} onChange={(e) => {
                  const limits = { ...form.customLimits };
                  if (!e.target.value) delete limits[key];
                  else limits[key] = Number(e.target.value);
                  setForm({ ...form, customLimits: limits });
                }} />
              </label>)}
            </div>
          </details>
          <div className="flex gap-2 sm:col-span-2">
            <Button size="sm" disabled={busy || form.reason.trim().length < 3} onClick={submit}>
              {busy ? "Salvando..." : "Salvar"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setForm(null)}>Cancelar</Button>
          </div>
        </div>
      ) : null}

      <ul className="mt-3 space-y-2">
        {q.isLoading ? <li className="text-xs text-muted-foreground">Carregando...</li> : null}
        {q.isError ? <li className="text-xs text-destructive">Não conseguimos carregar o histórico.</li> : null}
        {q.data && q.data.length === 0 ? <li className="text-xs text-muted-foreground">Nenhum acesso de cortesia registrado.</li> : null}
        {q.data?.map((g) => {
          const active = !g.revoked_at && new Date(g.starts_at).getTime() <= now && new Date(g.ends_at).getTime() > now;
          const status = g.revoked_at ? "Encerrado" : new Date(g.ends_at).getTime() <= now ? "Vencido" : active ? "Ativo" : "Agendado";
          const editable = !g.revoked_at && new Date(g.ends_at).getTime() > now;
          return (
            <li key={g.id} className="rounded-md border border-border p-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">Plano {g.plan_code} · {status}</span>
                {editable ? (
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" onClick={() => setForm({
                      grantId: g.id, planCode: g.plan_code, reason: g.reason,
                      customLimits: (g.custom_limits ?? {}) as Record<string, number>,
                      startsAt: toLocal(new Date(g.starts_at)), endsAt: toLocal(new Date(g.ends_at)),
                    })}>Alterar / estender</Button>
                    {confirmRevoke === g.id ? (
                      <>
                        <Button size="sm" variant="destructive" disabled={busy} onClick={() => doRevoke(g.id)}>Confirmar</Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirmRevoke(null)}>Não</Button>
                      </>
                    ) : (
                      <Button size="sm" variant="destructive" onClick={() => setConfirmRevoke(g.id)}>Encerrar</Button>
                    )}
                  </div>
                ) : null}
                {!editable ? <Button size="sm" variant="outline" onClick={() => setForm({
                  planCode: g.plan_code, reason: "", startsAt: toLocal(new Date()), endsAt: toLocal(new Date(Date.now() + 30 * 86400000)), customLimits: (g.custom_limits ?? {}) as Record<string, number>,
                })}>Renovar cortesia</Button> : null}
              </div>
              <p className="mt-1 text-muted-foreground">
                {formatDateTime(g.starts_at)} até {formatDateTime(g.ends_at)} · Motivo: {g.reason}
              </p>
              {g.custom_limits && Object.keys(g.custom_limits).length ? <p className="mt-1 text-muted-foreground">Limites: {Object.entries(g.custom_limits).map(([key, value]) => `${value} ${limitName(key)}`).join(" · ")}</p> : null}
              <p className="text-muted-foreground">
                Liberado por {g.granted_by_name ?? "administrador"} em {formatDateTime(g.created_at)}
                {g.revoked_at ? ` · Encerrado por ${g.revoked_by_name ?? "administrador"} em ${formatDateTime(g.revoked_at)}` : ""}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
