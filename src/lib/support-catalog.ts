/** Client-safe labels for the support & feedback center. */
export const FEEDBACK_KINDS = [
  { value: "support", label: "Pedir ajuda", hint: "Dúvidas ou problemas para usar a plataforma." },
  { value: "review", label: "Avaliação", hint: "Dê uma nota e conte o que achou." },
  { value: "complaint", label: "Reclamação", hint: "Algo não saiu como esperado." },
  { value: "bug", label: "Relatar erro", hint: "Algo quebrado ou funcionando errado." },
  { value: "suggestion", label: "Sugestão de melhoria", hint: "Ideias para deixar o Vendra melhor." },
] as const;

export const TICKET_STATUSES = [
  { value: "open", label: "Recebida" },
  { value: "in_progress", label: "Em análise" },
  { value: "resolved", label: "Resolvida" },
  { value: "closed", label: "Encerrada" },
] as const;

export function kindLabel(kind: string) {
  return FEEDBACK_KINDS.find((k) => k.value === kind)?.label ?? kind;
}
export function statusLabel(status: string) {
  return TICKET_STATUSES.find((s) => s.value === status)?.label ?? status;
}
