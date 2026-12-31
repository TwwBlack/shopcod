/**
 * Browser-safe labels for the plan catalogue.
 * The VALUES always come from the database (plans.limits / plans.capabilities);
 * this file only knows how to name them in Portuguese.
 */

export const LIMIT_ORDER = [
  "agentes",
  "mensagens_ia",
  "conexoes_whatsapp",
  "produtos",
  "automacoes",
  "membros",
] as const;

export type LimitKey = (typeof LIMIT_ORDER)[number];

const LIMIT_NAMES: Record<string, { one: string; many: string }> = {
  agentes: { one: "vendedor de IA", many: "vendedores de IA" },
  mensagens_ia: { one: "mensagem de IA por mês", many: "mensagens de IA por mês" },
  conexoes_whatsapp: { one: "conexão de WhatsApp", many: "conexões de WhatsApp" },
  produtos: { one: "produto no catálogo", many: "produtos no catálogo" },
  automacoes: { one: "automação", many: "automações" },
  membros: { one: "usuário na conta", many: "usuários na conta" },
};

export function limitName(key: string, plural = true) {
  const entry = LIMIT_NAMES[key];
  if (!entry) return key;
  return plural ? entry.many : entry.one;
}

export function formatQuantity(value: number) {
  return new Intl.NumberFormat("pt-BR").format(value);
}

/** "3 vendedores de IA", "1 conexão de WhatsApp". */
export function limitLine(key: string, value: number) {
  return `${formatQuantity(value)} ${limitName(key, value !== 1)}`;
}

export const CAPABILITY_LABELS: Record<string, string> = {
  catalogo: "Catálogo de produtos",
  atendimento_ia: "Atendimento automático no WhatsApp",
  simulacao: "Conversas de teste com o vendedor",
  metricas_basicas: "Painel com métricas básicas",
  followup: "Follow-up automático",
  qualificacao_leads: "Qualificação de leads",
  analytics_avancado: "Analytics avançado",
  recuperacao_clientes: "Recuperação de clientes",
  suporte_prioritario: "Suporte prioritário",
};

export function capabilityLabel(key: string) {
  return CAPABILITY_LABELS[key] ?? key;
}
