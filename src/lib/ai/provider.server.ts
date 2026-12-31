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

const TEXT_MODEL = "gpt-4o-mini";
const TRANSCRIPTION_MODEL = "gpt-4o-mini-transcribe";

export function aiProviderStatus() {
  return process.env["OPENAI_API_KEY"]
    ? { configured: true as const, provider: "openai", model: TEXT_MODEL }
    : { configured: false as const };
}

async function callOpenAI(path: string, body: string | FormData, fallback: string): Promise<any> {
  const key = process.env["OPENAI_API_KEY"];
  if (!key) throw new AIProviderNotConfiguredError();
  const headers: Record<string, string> = { Authorization: `Bearer ${key}` };
  if (typeof body === "string") headers["Content-Type"] = "application/json";
  let response: Response;
  try {
    response = await fetch(`https://api.openai.com/v1/${path}`, {
      method: "POST",
      headers,
      body,
      signal: AbortSignal.timeout(90000),
    });
  } catch (error) {
    console.error("[ai] falha de conexão", error);
    throw new Error(fallback);
  }
  if (!response.ok) {
    console.error("[ai] falha do provedor", response.status, (await response.text()).slice(0, 500));
    if (response.status === 429) throw new Error("Limite da IA atingido. Aguarde ou verifique os créditos.");
    throw new Error(fallback);
  }
  return response.json();
}

function toInput(message: ChatMessage) {
  const attachments = message.role === "user" ? (message.attachments ?? []) : [];
  const images = attachments.filter((item) => item.kind === "image");
  let text = message.content;
  if (attachments.some((item) => item.kind === "video")) {
    text = `${text}\n[O cliente enviou um vídeo que não pode ser analisado.]`.trim();
  }
  if (!images.length) return { role: message.role, content: text };
  return {
    role: message.role,
    content: [
      { type: "input_text", text: text || "Analise a imagem enviada." },
      ...images.map((item) => ({ type: "input_image", image_url: item.dataUrl, detail: "auto" })),
    ],
  };
}

async function generateText(messages: ChatMessage[], jsonMode = false): Promise<ProviderResult> {
  const fallback = "O vendedor não conseguiu responder agora.";
  const data = await callOpenAI(
    "responses",
    JSON.stringify({
      model: TEXT_MODEL,
      input: messages.map(toInput),
      reasoning: { effort: "low" },
      store: false,
      ...(jsonMode ? { text: { format: { type: "json_object" } } } : {}),
    }),
    fallback,
  );
  const text = (data.output ?? [])
    .flatMap((item: any) => item.content ?? [])
    .filter((part: any) => part.type === "output_text")
    .map((part: any) => part.text)
    .join("")
    .trim();
  if (!text) throw new Error(fallback);
  return { text, provider: "openai", model: TEXT_MODEL };
}

export async function generateReply(
  messages: ChatMessage[],
  _options: { temperature?: number } = {},
): Promise<ProviderResult> {
  return generateText(messages);
}

/** Vision call that must answer with a JSON object. Images are data URLs. */
export async function generateVisionJson(
  instruction: string,
  images: string[],
): Promise<{ json: unknown; provider: string; model: string }> {
  const result = await generateText(
    [
      {
        role: "user",
        content: `${instruction}\nResponda somente com um objeto JSON válido.`,
        attachments: images.map((dataUrl) => ({
          kind: "image" as const,
          dataUrl,
          mimeType: dataUrl.slice(5).split(";")[0] ?? "image/jpeg",
        })),
      },
    ],
    true,
  );
  try {
    return { json: JSON.parse(result.text), provider: result.provider, model: result.model };
  } catch {
    throw new Error("A IA não devolveu uma leitura válida. Tente uma foto mais nítida.");
  }
}

export async function transcribeAudioFile(
  bytes: Uint8Array,
  mimeType: string,
  fileName: string,
): Promise<string> {
  const audioBuffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(audioBuffer).set(bytes);
  const form = new FormData();
  form.append("file", new File([audioBuffer], fileName, { type: mimeType }));
  form.append("model", TRANSCRIPTION_MODEL);
  form.append("languages[]", "pt");
  const result = await callOpenAI("audio/transcriptions", form, "Não conseguimos transcrever esse áudio agora.");
  const text = String(result.text ?? "").trim();
  if (!text) throw new Error("Não foi possível entender o áudio. Tente falar mais perto do microfone.");
  return text;
}
