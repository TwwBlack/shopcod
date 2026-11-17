/**
 * AI provider abstraction. The rest of the product never talks to a model
 * directly — it calls generateReply(). Swapping providers happens here only.
 */
export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type ProviderResult = {
  text: string;
  provider: string;
  model: string;
  usage?: { prompt: number; completion: number } | undefined;
};

export class AIProviderNotConfiguredError extends Error {
  constructor() {
    super("Provedor de IA não configurado.");
    this.name = "AIProviderNotConfiguredError";
  }
}

type ProviderConfig = { name: string; baseUrl: string; apiKey: string; model: string };

function resolveProvider(): ProviderConfig | null {
  const openaiKey = process.env["OPENAI_API_KEY"];
  if (openaiKey) {
    return {
      name: "openai",
      baseUrl: "https://api.openai.com/v1",
      apiKey: openaiKey,
      model: process.env["OPENAI_MODEL"] ?? "gpt-4o-mini",
    };
  }
  const lovableKey = process.env["LOVABLE_API_KEY"];
  if (lovableKey) {
    return {
      name: "lovable-ai-gateway",
      baseUrl: "https://ai.gateway.lovable.dev/v1",
      apiKey: lovableKey,
      model: process.env["AI_MODEL"] ?? "google/gemini-3.8-flash",
    };
  }
  return null;
}

export function aiProviderStatus() {
  const provider = resolveProvider();
  return provider ? { configured: true as const, provider: provider.name, model: provider.model } : { configured: false as const };
}

export async function generateReply(
  messages: ChatMessage[],
  options: { temperature?: number } = {},
): Promise<ProviderResult> {
  const provider = resolveProvider();
  if (!provider) throw new AIProviderNotConfiguredError();

  const response = await fetch(`${provider.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: JSON.stringify({
      model: provider.model,
      messages,
      temperature: options.temperature ?? 0.4,
    }),
  });

  if (response.status === 429) throw new Error("Muitas mensagens em pouco tempo. Aguarde um instante.");
  if (response.status === 402) throw new Error("Os créditos de IA da plataforma acabaram.");
  if (!response.ok) {
    const detail = await response.text();
    console.error("[ai] resposta inválida do provedor", response.status, detail.slice(0, 500));
    throw new Error("O vendedor não conseguiu responder agora.");
  }

  const payload = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const text = payload.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("O vendedor não conseguiu responder agora.");

  return {
    text,
    provider: provider.name,
    model: provider.model,
    usage: payload.usage
      ? { prompt: payload.usage.prompt_tokens ?? 0, completion: payload.usage.completion_tokens ?? 0 }
      : undefined,
  };
}

/** Vision call that must answer with a JSON object. Images are data URLs. */
export async function generateVisionJson(
  instruction: string,
  images: string[],
): Promise<{ json: unknown; provider: string; model: string }> {
  const provider = resolveProvider();
  if (!provider) throw new AIProviderNotConfiguredError();
  const response = await fetch(`${provider.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${provider.apiKey}` },
    body: JSON.stringify({
      model: provider.model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: instruction },
            ...images.map((url) => ({ type: "image_url", image_url: { url } })),
          ],
        },
      ],
    }),
  });
  if (response.status === 429) throw new Error("Muitas leituras em pouco tempo. Aguarde um instante e tente de novo.");
  if (response.status === 402) throw new Error("Os créditos de IA da plataforma acabaram.");
  if (!response.ok) {
    console.error("[ai-vision] erro", response.status, (await response.text()).slice(0, 500));
    throw new Error("Não conseguimos ler as imagens agora. Tente novamente.");
  }
  const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const raw = payload.choices?.[0]?.message?.content ?? "";
  const cleaned = raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return { json: JSON.parse(cleaned), provider: provider.name, model: provider.model };
  } catch {
    throw new Error("A IA não devolveu uma leitura válida. Tente uma foto mais nítida.");
  }
}
