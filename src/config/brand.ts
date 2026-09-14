export const brand = {
  name: "Vendra",
  tagline: "Seu vendedor de IA no WhatsApp.",
  subtitle:
    "Atenda seus clientes, responda dúvidas e transforme mais conversas em oportunidades de venda — mesmo quando você não está disponível.",
  ctaPrimary: "Começar grátis",
  ctaSecondary: "Ver como funciona",
  company: "Vendra Tecnologia",
  supportEmail: "contato@shopcod.com.br",
  domainNote: "shopcod.lovable.app",
  siteUrl: "https://shopcod.lovable.app",
} as const;

export const personalities = [
  { value: "profissional", label: "Profissional" },
  { value: "amigavel", label: "Amigável" },
  { value: "consultiva", label: "Consultivo" },
  { value: "persuasiva", label: "Persuasivo" },
] as const;

export const objectives = [
  { value: "vender", label: "Vender produtos" },
  { value: "captar", label: "Captar leads" },
  { value: "agendar", label: "Agendar serviços" },
  { value: "duvidas", label: "Tirar dúvidas" },
  { value: "qualificar", label: "Qualificar clientes" },
] as const;

export const leadStatuses = [
  { value: "novo", label: "Novo" },
  { value: "em_atendimento", label: "Em atendimento" },
  { value: "interessado", label: "Interessado" },
  { value: "quente", label: "Quente" },
  { value: "aguardando_pagamento", label: "Aguardando pagamento" },
  { value: "cliente", label: "Cliente" },
  { value: "perdido", label: "Perdido" },
] as const;
