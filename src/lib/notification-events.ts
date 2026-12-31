/** Catalog of notification events. Client-safe: no secrets, only labels. */
export type NotificationScope = "admin" | "client";
export type NotificationChannel = "in_app" | "email" | "whatsapp" | "push";

/** Channels the platform can actually deliver today. Others are prepared but inactive. */
export const ACTIVE_CHANNELS: NotificationChannel[] = ["in_app"];

export type NotificationEvent = { type: string; label: string; defaultEnabled: boolean };

export const ADMIN_EVENTS: NotificationEvent[] = [
  { type: "new_user", label: "Novo usuário cadastrado", defaultEnabled: true },
  { type: "new_organization", label: "Nova organização criada", defaultEnabled: true },
  { type: "new_subscription", label: "Nova assinatura", defaultEnabled: true },
  { type: "subscription_canceled", label: "Assinatura cancelada", defaultEnabled: true },
  { type: "payment_approved", label: "Pagamento aprovado", defaultEnabled: true },
  { type: "payment_late", label: "Pagamento atrasado", defaultEnabled: true },
  { type: "payment_refused", label: "Pagamento recusado", defaultEnabled: true },
  { type: "refund", label: "Reembolso", defaultEnabled: true },
  { type: "chargeback", label: "Chargeback", defaultEnabled: true },
  { type: "plan_changed", label: "Novo plano contratado / upgrade / downgrade", defaultEnabled: true },
  { type: "integration_error", label: "Erro de integração", defaultEnabled: true },
  { type: "admin_whatsapp_connected", label: "WhatsApp conectado", defaultEnabled: false },
  { type: "admin_whatsapp_disconnected", label: "WhatsApp desconectado", defaultEnabled: true },
  { type: "system_error", label: "Erro crítico do sistema", defaultEnabled: true },
  { type: "support_ticket", label: "Nova mensagem de suporte, avaliação, reclamação, erro ou sugestão", defaultEnabled: true },
];

export const CLIENT_EVENTS: NotificationEvent[] = [
  { type: "new_lead", label: "Novo lead", defaultEnabled: true },
  { type: "lead_interested", label: "Lead interessado", defaultEnabled: true },
  { type: "lead_hot", label: "Lead quente", defaultEnabled: true },
  { type: "ai_sale", label: "Nova venda realizada pelo Vendedor IA", defaultEnabled: true },
  { type: "awaiting_payment", label: "Cliente aguardando pagamento", defaultEnabled: true },
  { type: "customer_recovered", label: "Cliente recuperado", defaultEnabled: true },
  { type: "new_conversation", label: "Nova conversa", defaultEnabled: true },
  { type: "handoff_human", label: "Conversa transferida para atendimento humano", defaultEnabled: true },
  { type: "whatsapp_disconnected", label: "WhatsApp desconectado", defaultEnabled: true },
  { type: "whatsapp_error", label: "Erro no WhatsApp", defaultEnabled: true },
  { type: "usage_near_limit", label: "Limite de mensagens de IA próximo", defaultEnabled: true },
  { type: "usage_limit_reached", label: "Limite de uso atingido", defaultEnabled: true },
  { type: "trial_ending", label: "Teste grátis próximo do fim", defaultEnabled: true },
  { type: "trial_ended", label: "Teste grátis encerrado", defaultEnabled: true },
  { type: "plan_expired", label: "Período do plano encerrado", defaultEnabled: true },
  { type: "renewal_soon", label: "Assinatura próxima da renovação", defaultEnabled: true },
  { type: "payment_failed", label: "Falha no pagamento", defaultEnabled: true },
  { type: "client_subscription_canceled", label: "Assinatura cancelada", defaultEnabled: true },
  { type: "support_reply", label: "Resposta da equipe às suas mensagens", defaultEnabled: true },
];

export function eventsFor(scope: NotificationScope) {
  return scope === "admin" ? ADMIN_EVENTS : CLIENT_EVENTS;
}

export function defaultEnabled(type: string) {
  return [...ADMIN_EVENTS, ...CLIENT_EVENTS].find((e) => e.type === type)?.defaultEnabled ?? true;
}
