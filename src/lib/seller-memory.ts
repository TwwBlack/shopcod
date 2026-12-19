export type AdaptiveMode = "off" | "pro" | "scale";

export type CommunicationPreferences = {
  response_length?: "curta" | "equilibrada" | "detalhada";
  formality?: "informal" | "neutra" | "formal";
  detail_level?: "simples" | "tecnico";
  pace?: "direto" | "conversado";
};

export function resolveAdaptiveMode(
  capabilities: string[],
  enabled: boolean,
): AdaptiveMode {
  if (!enabled || !capabilities.includes("vendedor_adaptativo")) return "off";
  return capabilities.includes("vendedor_adaptativo_aprimorado") ? "scale" : "pro";
}

export function deriveCommunicationPreferences(
  customerTexts: string[],
): CommunicationPreferences {
  const recent = customerTexts.map((text) => text.trim()).filter(Boolean).slice(-8);
  if (!recent.length) return {};
  const averageLength = recent.reduce((sum, text) => sum + text.length, 0) / recent.length;
  const joined = recent.join(" ").toLowerCase();
  const technical = /dimens|medida|voltagem|garantia|material|processador|memória|tecnic|especifica|composiç|compatív/.test(joined);
  const formal = /senhor|senhora|prezado|prezada|cordialmente|atenciosamente/.test(joined);
  const informal = /\bvaleu\b|\bbeleza\b|\bcara\b|kkk|rsrs|\btô\b|\bta\b/.test(joined);

  return {
    response_length: averageLength < 90 ? "curta" : averageLength > 230 ? "detalhada" : "equilibrada",
    formality: formal ? "formal" : informal ? "informal" : "neutra",
    detail_level: technical ? "tecnico" : "simples",
    pace: averageLength < 60 ? "direto" : "conversado",
  };
}

export function buildAdaptiveInstruction(
  mode: AdaptiveMode,
  preferences: CommunicationPreferences,
) {
  if (mode === "off") return "";
  const base = `VENDEDOR ADAPTATIVO
Adapte somente a forma desta resposta ao comportamento recente, sem rotular a personalidade do cliente e sem alterar fatos, regras ou sua identidade.
- Comprimento preferido: ${preferences.response_length ?? "equilibrada"}.
- Formalidade: ${preferences.formality ?? "neutra"}.
- Detalhamento: ${preferences.detail_level ?? "simples"}.
- Ritmo: ${preferences.pace ?? "conversado"}.
- Se houver comparação, organize as diferenças reais; se houver objeção de preço, apresente somente opções reais compatíveis, sem criar desconto.
- Facilite o próximo passo quando houver decisão, sem pressão nem urgência falsa.`;
  if (mode === "pro") return base;
  return `${base}
- No atendimento aprimorado, conecte preferências anteriores à mensagem atual, compare múltiplos produtos quando couber e recomende alternativas reais com critérios explícitos.
- Planeje uma progressão natural: esclarecer, recomendar, tratar dúvidas e combinar o próximo passo, sem alongar desnecessariamente.`;
}

export function shouldRefreshSummary(totalMessages: number, summarizedMessages: number) {
  return totalMessages - summarizedMessages >= 8;
}

export function normalizeSearchText(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export type MediaRequest = "image" | "video" | "menu" | "price_table" | "catalog" | null;

export function detectMediaRequest(text: string): MediaRequest {
  const value = normalizeSearchText(text);
  if (!value) return null;
  if (/cardapio|menu/.test(value)) return "menu";
  if (/tabela|lista de precos|precos dos produtos/.test(value)) return "price_table";
  if (/catalogo/.test(value)) return "catalog";
  if (/video|como funciona|demonstra/.test(value)) return "video";
  if (/foto|imagem|mostra|ver o produto|ver esse|ver este/.test(value)) return "image";
  return null;
}
