import { FileUp, Mic, Send, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MEDIA_ACCEPT, MEDIA_LIMITS, type IncomingMediaKind } from "@/lib/multimodal";

type MediaValue = {
  kind: IncomingMediaKind;
  dataUrl: string;
};

type SelectedMedia = MediaValue & {
  fileName: string;
  previewUrl: string;
};

export function SellerTestComposer({
  pending,
  onSend,
}: {
  pending: boolean;
  onSend: (message: string, media?: MediaValue) => Promise<void>;
}) {
  const [message, setMessage] = useState("");
  const [media, setMedia] = useState<SelectedMedia | null>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);

  useEffect(() => {
    return () => {
      if (media) URL.revokeObjectURL(media.previewUrl);
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, [media]);

  function chooseFile(file: File, forcedKind?: IncomingMediaKind) {
    const kind = forcedKind ?? (file.type.startsWith("image/")
      ? "image"
      : file.type.startsWith("video/")
        ? "video"
        : file.type.startsWith("audio/")
          ? "audio"
          : null);
    if (!kind) {
      setError("Escolha uma imagem, um áudio ou um vídeo nos formatos informados.");
      return;
    }
    const limit = kind === "image"
      ? MEDIA_LIMITS.imageBytes
      : kind === "audio"
        ? MEDIA_LIMITS.audioBytes
        : MEDIA_LIMITS.videoBytes;
    if (file.size > limit) {
      setError(`O arquivo deve ter no máximo ${Math.floor(limit / 1024 / 1024)} MB.`);
      return;
    }

    setError(null);
    const reader = new FileReader();
    reader.onerror = () => setError("Não conseguimos ler esse arquivo. Tente novamente.");
    reader.onload = () => {
      setMedia({
        kind,
        dataUrl: String(reader.result),
        fileName: file.name || `gravacao.${file.type.split("/")[1] ?? "webm"}`,
        previewUrl: URL.createObjectURL(file),
      });
    };
    reader.readAsDataURL(file);
  }

  async function startRecording() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Este navegador não permite gravar áudio. Você ainda pode anexar um arquivo.");
      return;
    }
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ["audio/webm", "audio/ogg", "audio/mp4"]
        .find((item) => MediaRecorder.isTypeSupported(item));
      const mediaRecorder = new MediaRecorder(audioStream, mimeType ? { mimeType } : undefined);
      stream.current = audioStream;
      recorder.current = mediaRecorder;
      chunks.current = [];
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size) chunks.current.push(event.data);
      };
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks.current, { type: mediaRecorder.mimeType || "audio/webm" });
        audioStream.getTracks().forEach((track) => track.stop());
        stream.current = null;
        setRecording(false);
        if (!blob.size) {
          setError("A gravação ficou vazia. Tente novamente.");
          return;
        }
        chooseFile(new File([blob], `gravacao.${mediaRecorder.mimeType.split("/")[1] ?? "webm"}`, { type: mediaRecorder.mimeType }), "audio");
      };
      mediaRecorder.start();
      setRecording(true);
    } catch {
      setError("Não conseguimos acessar o microfone. Libere a permissão ou anexe um áudio.");
    }
  }

  async function submit() {
    if (pending || (!message.trim() && !media)) return;
    try {
      await onSend(message, media ? { kind: media.kind, dataUrl: media.dataUrl } : undefined);
      setMessage("");
      setMedia(null);
      setError(null);
      if (fileInput.current) fileInput.current.value = "";
    } catch {
      // The parent shows the server error and keeps the draft for another attempt.
    }
  }

  return (
    <div className="border-t border-border p-3">
      {media ? (
        <div className="mb-3 flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3">
          {media.kind === "image" ? (
            <img src={media.previewUrl} alt="Prévia da imagem" width={112} height={96} className="h-24 w-28 rounded-md object-cover" />
          ) : media.kind === "video" ? (
            <video src={media.previewUrl} controls preload="none" className="h-28 w-40 rounded-md bg-black" />
          ) : (
            <audio src={media.previewUrl} controls preload="metadata" className="min-w-0 flex-1" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium">{media.fileName}</p>
            <p className="text-xs text-muted-foreground">O arquivo será processado de verdade pelo vendedor.</p>
          </div>
          <Button type="button" size="icon" variant="ghost" onClick={() => setMedia(null)} aria-label="Remover mídia">
            <X className="size-4" aria-hidden />
          </Button>
        </div>
      ) : null}

      {error ? <p role="alert" className="mb-2 text-sm text-destructive">{error}</p> : null}

      <div className="flex items-end gap-2">
        <Textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Escreva como se fosse o cliente"
          aria-label="Mensagem de teste"
          rows={2}
          className="min-h-10 resize-none"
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
          aria-label="Arquivo de mídia"
          accept={`${MEDIA_ACCEPT.image},${MEDIA_ACCEPT.audio},${MEDIA_ACCEPT.video}`}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) chooseFile(file);
          }}
        />
        <Button type="button" size="icon" variant="outline" onClick={() => fileInput.current?.click()} aria-label="Anexar imagem, áudio ou vídeo" disabled={pending || recording}>
          <FileUp className="size-4" aria-hidden />
        </Button>
        <Button
          type="button"
          size="icon"
          variant={recording ? "destructive" : "outline"}
          onClick={() => recording ? recorder.current?.stop() : void startRecording()}
          aria-label={recording ? "Parar gravação" : "Gravar áudio"}
          disabled={pending}
        >
          {recording ? <Square className="size-4" aria-hidden /> : <Mic className="size-4" aria-hidden />}
        </Button>
        <Button type="button" size="icon" onClick={() => void submit()} disabled={pending || (!message.trim() && !media)} aria-label="Enviar teste">
          <Send className="size-4" aria-hidden />
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {pending ? "Processando a mensagem e a mídia…" : "Imagem até 5 MB, áudio até 10 MB e vídeo até 16 MB. Enter envia; Shift + Enter quebra a linha."}
      </p>
    </div>
  );
}
