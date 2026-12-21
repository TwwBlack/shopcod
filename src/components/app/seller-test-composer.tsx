import { Image, Loader2, Mic, Send, Square, Video, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  baseMimeType,
  detectMediaKind,
  formatBytes,
  readFileAsDataUrl,
  readVideoDuration,
  validateMediaFile,
  validateVideoDuration,
} from "@/lib/media-validation";
import { MEDIA_ACCEPT, MEDIA_LIMITS, type IncomingMediaKind } from "@/lib/multimodal";

type MediaValue = {
  kind: IncomingMediaKind;
  dataUrl: string;
};

type SelectedMedia = MediaValue & {
  fileName: string;
  sizeBytes: number;
  previewUrl: string;
};

const MB = 1024 * 1024;
const ERROR_TOAST_ID = "seller-test-composer-error";

function showError(message: string) {
  // O mesmo id evita empilhar vários avisos iguais.
  toast.error(message, { id: ERROR_TOAST_ID });
}

function formatClock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  return `${minutes}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

export function SellerTestComposer({
  pending,
  onSend,
}: {
  pending: boolean;
  onSend: (message: string, media?: MediaValue) => Promise<void>;
}) {
  const [message, setMessage] = useState("");
  const [media, setMedia] = useState<SelectedMedia | null>(null);
  const [reading, setReading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  // `pending` só muda no próximo render; a trava abaixo impede dois envios no mesmo instante.
  const sending = useRef(false);

  const busy = pending || reading;
  const previewUrl = media?.previewUrl;

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      const active = recorder.current;
      if (active && active.state !== "inactive") {
        active.onstop = null;
        active.stop();
      }
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setRecordingSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  async function chooseFile(file: File, forcedKind?: IncomingMediaKind) {
    try {
      const kind = forcedKind ?? detectMediaKind(file.type);
      if (!kind) {
        showError("Escolha uma imagem, um áudio ou um vídeo.");
        return;
      }

      const invalid = validateMediaFile(file, kind);
      if (invalid) {
        showError(invalid);
        return;
      }

      setReading(true);
      if (kind === "video") {
        const durationError = validateVideoDuration(await readVideoDuration(file));
        if (durationError) {
          showError(durationError);
          return;
        }
      }

      const dataUrl = await readFileAsDataUrl(file);
      toast.dismiss(ERROR_TOAST_ID);
      setMedia({
        kind,
        dataUrl,
        fileName: file.name || `gravacao.${baseMimeType(file.type).split("/")[1] ?? "webm"}`,
        sizeBytes: file.size,
        previewUrl: URL.createObjectURL(file),
      });
    } catch (error) {
      showError(
        error instanceof Error
          ? error.message
          : "Não conseguimos ler esse arquivo. Tente novamente.",
      );
    } finally {
      setReading(false);
      // Permite escolher o mesmo arquivo de novo depois de remover ou de um erro.
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      showError("Este navegador não permite gravar áudio. Você ainda pode anexar um arquivo.");
      return;
    }
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ["audio/webm", "audio/ogg", "audio/mp4"].find((item) =>
        MediaRecorder.isTypeSupported(item),
      );
      const mediaRecorder = new MediaRecorder(audioStream, mimeType ? { mimeType } : undefined);
      stream.current = audioStream;
      recorder.current = mediaRecorder;
      chunks.current = [];
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size) chunks.current.push(event.data);
      };
      mediaRecorder.onstop = () => {
        const type = baseMimeType(mediaRecorder.mimeType || mimeType || "audio/webm");
        const blob = new Blob(chunks.current, { type });
        audioStream.getTracks().forEach((track) => track.stop());
        stream.current = null;
        setRecording(false);
        if (!blob.size) {
          showError("A gravação ficou vazia. Tente novamente.");
          return;
        }
        void chooseFile(
          new File([blob], `gravacao.${type.split("/")[1] ?? "webm"}`, { type }),
          "audio",
        );
      };
      setRecordingSeconds(0);
      mediaRecorder.start();
      setRecording(true);
    } catch {
      showError("Não conseguimos acessar o microfone. Libere a permissão ou anexe um áudio.");
    }
  }

  async function submit() {
    if (sending.current || busy || recording || (!message.trim() && !media)) return;
    sending.current = true;
    try {
      await onSend(message, media ? { kind: media.kind, dataUrl: media.dataUrl } : undefined);
      setMessage("");
      setMedia(null);
    } catch {
      // A página mostra o erro do servidor e mantém o rascunho para uma nova tentativa.
    } finally {
      sending.current = false;
    }
  }

  const hint = pending
    ? "O vendedor está processando sua mensagem. Isso pode levar alguns segundos."
    : reading
      ? "Preparando o arquivo…"
      : recording
        ? `Gravando ${formatClock(recordingSeconds)}. Toque em parar para anexar o áudio.`
        : `Imagem até ${Math.floor(MEDIA_LIMITS.imageBytes / MB)} MB, áudio até ${Math.floor(MEDIA_LIMITS.audioBytes / MB)} MB e vídeo até ${Math.floor(MEDIA_LIMITS.videoBytes / MB)} MB e ${MEDIA_LIMITS.videoSeconds} s. Enter envia; Shift + Enter quebra a linha.`;

  return (
    <div className="border-t border-border p-3">
      {media ? (
        <div className="mb-3 space-y-2 rounded-lg border border-border bg-muted/30 p-3">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{media.fileName}</p>
              <p className="text-xs text-muted-foreground">
                {formatBytes(media.sizeBytes)} · O arquivo será processado de verdade pelo vendedor.
              </p>
            </div>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setMedia(null)}
              disabled={pending}
              aria-label="Remover mídia"
            >
              <X className="size-4" aria-hidden />
            </Button>
          </div>
          {media.kind === "image" ? (
            <img
              src={media.previewUrl}
              alt="Prévia da imagem"
              width={160}
              height={120}
              className="max-h-40 w-auto max-w-full rounded-md object-contain"
            />
          ) : media.kind === "video" ? (
            <video
              src={media.previewUrl}
              controls
              playsInline
              preload="metadata"
              className="max-h-40 w-full max-w-xs rounded-md bg-black"
            />
          ) : (
            <audio src={media.previewUrl} controls preload="metadata" className="w-full min-w-0" />
          )}
        </div>
      ) : null}

      <div className="flex items-end gap-2">
        <Textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Escreva como se fosse o cliente"
          aria-label="Mensagem de teste"
          aria-busy={pending}
          readOnly={pending}
          rows={2}
          className="min-h-10 min-w-0 resize-none"
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void submit();
            }
          }}
        />
        <input
          ref={fileInput}
          type="file"
          className="sr-only"
          aria-label="Arquivo de áudio"
          accept={MEDIA_ACCEPT.audio}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void chooseFile(file);
          }}
        />
        <input
          ref={fileInput}
          type="file"
          className="sr-only"
          aria-label="Arquivo de áudio"
          accept={MEDIA_ACCEPT.audio}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void chooseFile(file);
          }}
        />
        <input
          ref={imageInput}
          type="file"
          className="sr-only"
          aria-label="Foto da simulação"
          accept={MEDIA_ACCEPT.image}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void chooseFile(file);
          }}
        />
        <input
          ref={videoInput}
          type="file"
          className="sr-only"
          aria-label="Vídeo da simulação"
          accept={MEDIA_ACCEPT.video}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void chooseFile(file);
          }}
        />
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="shrink-0"
          onClick={() => imageInput.current?.click()}
          aria-label="Anexar foto"
          disabled={busy || recording}
        >
          <Image className="size-4" aria-hidden />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="shrink-0"
          onClick={() => videoInput.current?.click()}
          aria-label="Anexar vídeo"
          disabled={busy || recording}
        >
          <Video className="size-4" aria-hidden />
        </Button>
        <Button
          type="button"
          size="icon"
          variant={recording ? "destructive" : "outline"}
          className="shrink-0"
          onClick={() => (recording ? recorder.current?.stop() : void startRecording())}
          aria-label={recording ? "Parar gravação" : "Gravar áudio"}
          disabled={busy}
        >
          {recording ? (
            <Square className="size-4" aria-hidden />
          ) : (
            <Mic className="size-4" aria-hidden />
          )}
        </Button>
        <Button
          type="button"
          size="icon"
          className="shrink-0"
          onClick={() => void submit()}
          disabled={busy || recording || (!message.trim() && !media)}
          aria-label={pending ? "Enviando mensagem" : "Enviar teste"}
        >
          {pending ? (
            <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden />
          ) : (
            <Send className="size-4" aria-hidden />
          )}
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground" role="status">
        {hint}
      </p>
    </div>
  );
}
