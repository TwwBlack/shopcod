import {
  ConfigurationError,
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  streamChatCompletion,
  streamResponse,
  transcribeAudio,
  type ResponsesInputItem,
} from "@lovable.dev/ai-gateway";

/** AI provider abstraction. Seller code never calls a model directly. */
export type AIAttachment = {
  kind: "image" | "video";
  dataUrl: string;
  mimeType: string;
};

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
  attachments?: AIAttachment[];
};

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

const TEXT_MODEL = "openai/gpt-6-astra" as const;
const VIDEO_MODEL = "google/gemini-3.8-flash" as const;
const TRANSCRIPTION_MODEL = "openai/gpt-transcribe" as const;

export function aiProviderStatus() {
  return process.env["LOVABLE_API_KEY"]
    ? { configured: true as const, provider: "lovable-ai-gateway", model: TEXT_MODEL }
    : { configured: false as const };
}

function providerFailure(error: unknown, fallback: string): Error {
  if (error instanceof ConfigurationError) return new AIProviderNotConfiguredError();
  if (error instanceof RateLimitError || (error instanceof GatewayError && error.httpStatus === 429)) {
    return new Error("Muitas mensagens em pouco tempo. Aguarde um instante.");
  }
  if (error instanceof PaymentRequiredError || (error instanceof GatewayError && error.httpStatus === 402)) {
    return new Error("Os créditos de IA da plataforma acabaram.");
  }
  if (error instanceof GatewayError) {
    console.error("[ai] falha do provedor", { code: error.code, status: error.httpStatus, ids: error.ids });
  } else {
    console.error("[ai] falha inesperada", error);
  }
  return new Error(fallback);
}

function responseInput(messages: ChatMessage[]): ResponsesInputItem[] {
  return messages.map((message): ResponsesInputItem => {
    if (message.role === "assistant") {
      return {
        role: "assistant",
        content: [{ type: "output_text", text: message.content, annotations: [], logprobs: [] }],
      };
    }
    if (message.role === "user" && message.attachments?.some((item) => item.kind === "image")) {
      return {
        role: "user",
        content: [
          { type: "input_text", text: message.content || "Analise a imagem enviada." },
          ...message.attachments.filter((item) => item.kind === "image").map((item) => ({
            type: "input_image" as const,
            image_url: item.dataUrl,
            detail: "auto" as const,
          })),
        ],
      };
    }
    return { role: message.role, content: message.content };
  });
}

async function generateOpenAIText(messages: ChatMessage[], jsonMode = false): Promise<ProviderResult> {
  try {
    const stream = await streamResponse({
      model: TEXT_MODEL,
      input: responseInput(messages),
      reasoning: { effort: "low" },
      ...(jsonMode ? { text: { format: { type: "json_object" } } } : {}),
    });
    let text = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
    }
    const clean = text.trim();
    if (!clean) throw new Error("O vendedor não conseguiu responder agora.");
    return { text: clean, provider: "lovable-ai-gateway", model: TEXT_MODEL };
  } catch (error) {
    throw providerFailure(error, "O vendedor não conseguiu responder agora.");
  }
}

async function generateVideoText(messages: ChatMessage[]): Promise<ProviderResult> {
  try {
    const stream = await streamChatCompletion({
      model: VIDEO_MODEL,
      messages: messages.map((message) => {
        if (message.role !== "user") return { role: message.role, content: message.content };
        const content: Array<
          | { type: "text"; text: string }
          | { type: "image_url"; image_url: { url: string } }
          | { type: "video_url"; video_url: { url: string; processing: "static" } }
        > = [{ type: "text", text: message.content || "Analise o vídeo enviado." }];
        for (const attachment of message.attachments ?? []) {
          if (attachment.kind === "image") {
            content.push({ type: "image_url", image_url: { url: attachment.dataUrl } });
          } else {
            content.push({
              type: "video_url",
              video_url: { url: attachment.dataUrl, processing: "static" },
            });
          }
        }
        return { role: "user", content };
      }),
    });
    let text = "";
    for await (const event of stream) {
      for (const choice of event.choices ?? []) text += choice.delta?.content ?? "";
    }
    const clean = text.trim();
    if (!clean) throw new Error("Não conseguimos analisar o vídeo agora.");
    return { text: clean, provider: "lovable-ai-gateway", model: VIDEO_MODEL };
  } catch (error) {
    throw providerFailure(error, "Não conseguimos analisar o vídeo agora. Tente um arquivo menor.");
  }
}

export async function generateReply(
  messages: ChatMessage[],
  _options: { temperature?: number } = {},
): Promise<ProviderResult> {
  return messages.some((message) => message.attachments?.some((item) => item.kind === "video"))
    ? generateVideoText(messages)
    : generateOpenAIText(messages);
}

/** Vision call that must answer with a JSON object. Images are data URLs. */
export async function generateVisionJson(
  instruction: string,
  images: string[],
): Promise<{ json: unknown; provider: string; model: string }> {
  const result = await generateOpenAIText([
    {
      role: "user",
      content: `${instruction}\nResponda somente com um objeto JSON válido.`,
      attachments: images.map((dataUrl) => ({
        kind: "image" as const,
        dataUrl,
        mimeType: dataUrl.slice(5).split(";")[0] ?? "image/jpeg",
      })),
    },
  ], true);
  const cleaned = result.text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return { json: JSON.parse(cleaned), provider: result.provider, model: result.model };
  } catch {
    throw new Error("A IA não devolveu uma leitura válida. Tente uma foto mais nítida.");
  }
}

export async function transcribeAudioFile(
  bytes: Uint8Array,
  mimeType: string,
  fileName: string,
): Promise<string> {
  try {
    const audioBuffer = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(audioBuffer).set(bytes);
    const result = await transcribeAudio({
      model: TRANSCRIPTION_MODEL,
      file: new File([audioBuffer], fileName, { type: mimeType }),
      language: "pt",
      response_format: "json",
    });
    const text = typeof result === "string" ? result.trim() : result.text.trim();
    if (!text) throw new Error("Não foi possível entender o áudio. Tente falar mais perto do microfone.");
    return text;
  } catch (error) {
    throw providerFailure(error, "Não conseguimos transcrever esse áudio agora.");
  }
}
