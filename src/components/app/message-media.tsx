import { ImageOff, Paperclip } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { formatBytes } from "@/lib/media-validation";
import { cn } from "@/lib/utils";

export type MessageMediaProps = {
  /** `conversation_messages.message_type`: image, video, audio ou document. */
  type: string;
  /** URL assinada (expira em poucos minutos). */
  url: string | null;
  mediaPath: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  transcription: string | null;
  /** Define as cores: bolha do cliente (neutra) ou do vendedor/equipe (primária). */
  fromCustomer: boolean;
};

/**
 * Mídia dentro de uma bolha de conversa.
 *
 * A URL assinada muda a cada consulta. Para não reiniciar um áudio ou vídeo que
 * está tocando, mantemos a primeira URL e só trocamos quando o navegador acusa
 * erro (por exemplo, quando ela expirou).
 */
export function MessageMedia({
  type,
  url,
  mediaPath,
  mimeType,
  sizeBytes,
  transcription,
  fromCustomer,
}: MessageMediaProps) {
  const latestUrl = useRef(url);
  const [src, setSrc] = useState(url);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    latestUrl.current = url;
  }, [url]);

  useEffect(() => {
    if (url && (!src || (failed && url !== src))) {
      setSrc(url);
      setFailed(false);
    }
  }, [url, src, failed]);

  function handleError() {
    const fresh = latestUrl.current;
    if (fresh && fresh !== src) {
      setSrc(fresh);
      return;
    }
    setFailed(true);
  }

  const hasFile = Boolean(mediaPath || url);
  const available = Boolean(src) && !failed;

  return (
    <div className="mb-2 space-y-2">
      {hasFile && !available ? (
        <p className="flex items-center gap-2 text-xs opacity-80">
          <ImageOff className="size-4 shrink-0" aria-hidden />
          A mídia não está disponível agora.
        </p>
      ) : null}

      {available && src ? renderMedia() : null}

      {type === "audio" && transcription ? (
        <div
          className={cn(
            "rounded-md border-l-2 px-2 py-1 text-xs",
            fromCustomer
              ? "border-border bg-background/60 text-foreground"
              : "border-primary-foreground/40 bg-primary-foreground/10 text-primary-foreground",
          )}
        >
          <p className="font-medium opacity-80">Transcrição do áudio</p>
          <p className="whitespace-pre-wrap break-words">{transcription}</p>
        </div>
      ) : null}
    </div>
  );

  function renderMedia() {
    if (type === "image") {
      return (
        <a
          href={src ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Abrir imagem em nova aba"
          className="block w-full max-w-xs overflow-hidden rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-sm"
        >
          <img
            src={src ?? undefined}
            alt="Imagem enviada na conversa"
            width={320}
            height={240}
            loading="lazy"
            decoding="async"
            onError={handleError}
            className="h-auto max-h-64 w-full rounded-md object-cover"
          />
        </a>
      );
    }

    if (type === "video") {
      return (
        <video
          src={src ?? undefined}
          controls
          playsInline
          preload="metadata"
          aria-label="Vídeo enviado na conversa"
          onError={handleError}
          className="max-h-64 w-full max-w-xs rounded-md bg-black sm:max-w-sm"
        />
      );
    }

    if (type === "audio") {
      return (
        <audio
          src={src ?? undefined}
          controls
          preload="metadata"
          aria-label="Áudio enviado na conversa"
          onError={handleError}
          className="w-full min-w-0 max-w-xs rounded-full sm:max-w-sm"
        />
      );
    }

    const isPdf = mimeType === "application/pdf";
    return (
      <a
        href={src ?? undefined}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "flex w-full min-w-0 max-w-xs items-center gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-sm",
          fromCustomer
            ? "border-border bg-background/70 text-foreground hover:bg-background"
            : "border-primary-foreground/30 bg-primary-foreground/10 text-primary-foreground hover:bg-primary-foreground/20",
        )}
      >
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-md",
            fromCustomer ? "bg-muted text-muted-foreground" : "bg-primary-foreground/15",
          )}
        >
          <Paperclip className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {isPdf ? "Documento PDF" : "Documento"}
          </span>
          <span className="block text-xs opacity-80">
            {sizeBytes ? `${formatBytes(sizeBytes)} · ` : ""}Abrir em nova aba
          </span>
        </span>
      </a>
    );
  }
}
