import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSupportContact, saveSupportContact } from "@/lib/support.functions";

export function SupportContactForm() {
  const fetch = useServerFn(getSupportContact);
  const save = useServerFn(saveSupportContact);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["support-contact"], queryFn: () => fetch() });
  const [draft, setDraft] = useState<{ email: string; whatsapp: string; hours: string } | null>(null);
  const form = draft ?? q.data ?? { email: "", whatsapp: "", hours: "" };
  const mutation = useMutation({
    mutationFn: () => save({ data: form }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["support-contact"] });
      setDraft(null);
      toast.success("Contato atualizado.");
    },
    onError: () => toast.error("Não conseguimos salvar. Confira o e-mail e tente novamente."),
  });
  return (
    <details className="mt-5 border-y border-border py-3">
      <summary className="cursor-pointer text-sm font-medium">Contato alternativo do suporte</summary>
      <form className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }}>
        <label className="text-sm">E-mail de suporte
          <Input type="email" value={form.email} disabled={!q.data} onChange={(e) => setDraft({ ...form, email: e.target.value })} />
        </label>
        <label className="text-sm">WhatsApp de suporte
          <Input type="tel" maxLength={30} value={form.whatsapp} disabled={!q.data} onChange={(e) => setDraft({ ...form, whatsapp: e.target.value })} />
        </label>
        <label className="text-sm">Horário de atendimento
          <Input maxLength={120} value={form.hours} disabled={!q.data} onChange={(e) => setDraft({ ...form, hours: e.target.value })} />
        </label>
        {q.isError ? <p className="text-sm text-destructive">Não conseguimos carregar o contato.</p> : null}
        <div><Button type="submit" size="sm" disabled={!q.data || mutation.isPending}>{mutation.isPending ? "Salvando…" : "Salvar contato"}</Button></div>
      </form>
    </details>
  );
}