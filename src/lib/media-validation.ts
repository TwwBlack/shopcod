import { MEDIA_LIMITS, type IncomingMediaKind } from "./multimodal";

/**
 * Validação de mídia no navegador, antes do upload. Os limites vêm de
 * `multimodal.ts` (fonte única). O servidor continua sendo a autoridade final:
 * ele confere os "magic bytes" em `multimodal.server.ts`.
 */

export type UploadMediaKind = IncomingMediaKind | "document";

const MB = 1024 * 1024;

const ACCEPTED_TYPES: Record<Exclude<UploadMediaKind, "audio">, readonly string[]> = {
  image: ["image/png", "image/jpeg", "image/webp"],
  video: ["video/mp4", "video/quicktime"],
  document: ["application/pdf", "image/png", "image/jpeg", "image/webp"],
};

const FORMAT_HINTS: Record<Exclude<UploadMediaKind, "audio">, string> = {
  image: "PNG, JPG ou WebP",
  video: "MP4 ou MOV",
  document: "PDF, PNG, JPG ou WebP",
};

const KIND_LABELS: Record<UploadMediaKind, string> = {
  image: "imagens",
  audio: "áudios",
  video: "vídeos",
  document: "documentos",
};

/** "audio/webm;codecs=opus" -> "audio/webm" */
export function baseMimeType(type: string): string {
  return (type.split(";")[0] ?? "").trim().toLowerCase();
}

export function detectMediaKind(type: string): IncomingMediaKind | null {
  const base = baseMimeType(type);
  if (base.startsWith("image/")) return "image";
  if (base.startsWith("video/")) return "video";
  if (base.startsWith("audio/")) return "audio";
  return null;
}

export function mediaLimitBytes(kind: UploadMediaKind): number {
  switch (kind) {
    case "image":
      return MEDIA_LIMITS.imageBytes;
    case "audio":
      return MEDIA_LIMITS.audioBytes;
    case "video":
      return MEDIA_LIMITS.videoBytes;
    case "document":
      return MEDIA_LIMITS.documentBytes;
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MB) return `${Math.round(bytes / 1024)} KB`;
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(bytes / MB)} MB`;
}

/** Retorna a mensagem de erro (em PT-BR) ou `null` quando o arquivo é válido. */
export function validateMediaFile(
  file: { size: number; type: string },
  kind: UploadMediaKind,
): string | null {
  if (file.size <= 0) return "O arquivo está vazio. Escolha outro.";

  const base = baseMimeType(file.type);
  if (kind === "audio") {
    // Navegadores nomeiam áudios de formas diferentes (x-m4a, x-wav...). Só barramos o que claramente não é áudio.
    if (base && !base.startsWith("audio/")) return "Escolha um arquivo de áudio.";
  } else if (!ACCEPTED_TYPES[kind].includes(base)) {
    return `Formato não aceito. Use ${FORMAT_HINTS[kind]}.`;
  }

  const limit = mediaLimitBytes(kind);
  if (file.size > limit) {
    return `O arquivo tem ${formatBytes(file.size)}, mas o limite para ${KIND_LABELS[kind]} é ${Math.floor(limit / MB)} MB.`;
  }
  return null;
}

/** `null` ou `undefined` significam "não foi possível ler a duração": o servidor valida depois. */
export function validateVideoDuration(seconds: number | null | undefined): string | null {
  if (seconds == null || !Number.isFinite(seconds)) return null;
  if (seconds > MEDIA_LIMITS.videoSeconds) {
    return `O vídeo tem ${Math.ceil(seconds)} segundos, mas o limite é de ${MEDIA_LIMITS.videoSeconds} segundos.`;
  }
  return null;
}

/** Só funciona no navegador. Fora dele (ou se o codec não for lido) devolve `null`. */
export function readVideoDuration(file: Blob, timeoutMs = 5000): Promise<number | null> {
  if (typeof document === "undefined" || typeof URL === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    let timer: ReturnType<typeof setTimeout> | undefined;
    let settled = false;

    const finish = (value: number | null) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
      resolve(value);
    };

    timer = setTimeout(() => finish(null), timeoutMs);
    video.preload = "metadata";
    video.muted = true;
    video.onloadedmetadata = () => finish(Number.isFinite(video.duration) ? video.duration : null);
    video.onerror = () => finish(null);
    video.src = url;
  });
}

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Não conseguimos ler o arquivo. Tente novamente."));
    reader.readAsDataURL(file);
  });
}

const FALLBACK_MEDIA_TEXTS = new Set([
  "Áudio enviado pelo cliente.",
  "Imagem enviada pelo cliente.",
  "Vídeo enviado pelo cliente.",
]);

/**
 * Texto que deve aparecer na bolha. Esconde os textos automáticos gravados pelo
 * pipeline quando a mídia (ou a transcrição) já mostra a mesma informação.
 */
export function visibleMessageText(input: {
  content: string;
  hasMedia: boolean;
  transcription?: string | null;
}): string {
  if (!input.hasMedia) return input.content;
  if (FALLBACK_MEDIA_TEXTS.has(input.content)) return "";
  if (input.transcription && input.content === `Áudio transcrito: ${input.transcription}`) return "";
  return input.content;
}
