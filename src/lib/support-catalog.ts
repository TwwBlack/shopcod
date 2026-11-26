/** Client-safe labels for the support & feedback center. */
export const FEEDBACK_KINDS = [
  { value: "support", label: "Pedir ajuda", hint: "Dúvidas ou problemas para usar a plataforma." },
  { value: "review", label: "Avaliação", hint: "Dê uma nota e conte o que achou." },
  { value: "complaint", label: "Reclamação", hint: "Algo não saiu como esperado." },
  { value: "bug", label: "Relatar erro", hint: "Algo quebrado ou funcionando errado." },
  { value: "suggestion", label: "Sugestão de melhoria", hint: "Ideias para deixar o Vendra melhor." },
] as const;

export const TICKET_STATUSES = [
  { value: "open", label: "Aberto" },
  { value: "in_progress", label: "Em atendimento" },
  { value: "waiting_customer", label: "Aguardando resposta do cliente" },
  { value: "resolved", label: "Resolvido" },
  { value: "closed", label: "Fechado" },
] as const;

export function kindLabel(kind: string) {
  return FEEDBACK_KINDS.find((k) => k.value === kind)?.label ?? kind;
}
export function statusLabel(status: string) {
  return TICKET_STATUSES.find((s) => s.value === status)?.label ?? status;
}

export const SUPPORT_CATEGORIES = [
  { value: "plan_expired", label: "Plano vencido" },
  { value: "trial_ended", label: "Teste grátis terminou" },
  { value: "payment_failed", label: "Pagamento não aprovado" },
  { value: "subscription_canceled", label: "Assinatura cancelada" },
  { value: "whatsapp", label: "WhatsApp desconectado" },
  { value: "integration", label: "Erro em integração" },
  { value: "ai_stopped", label: "Vendedor IA parou de responder" },
  { value: "products", label: "Erro ao cadastrar produtos" },
  { value: "usage", label: "Dificuldade para usar" },
  { value: "billing", label: "Ajuda com cobrança" },
  { value: "other", label: "Outro assunto" },
] as const;
export function categoryLabel(c: string | null | undefined) {
  return SUPPORT_CATEGORIES.find((x) => x.value === c)?.label ?? null;
}
