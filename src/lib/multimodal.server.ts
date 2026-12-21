import { MEDIA_LIMITS, type IncomingMediaKind } from "./multimodal";

export type ParsedMedia = {
  bytes: Uint8Array;
  mimeType: string;
  extension: string;
  sizeBytes: number;
};

function base64Bytes(value: string) {
  const normalized = value.replace(/\s/g, "");
  if (!normalized || !/^[a-zA-Z0-9+/]*={0,2}$/.test(normalized) || normalized.length % 4 === 1) {
    throw new Error("O arquivo está corrompido. Tente enviá-lo novamente.");
  }
  return new Uint8Array(Buffer.from(normalized, "base64"));
}

function startsWith(bytes: Uint8Array, values: number[]) {
  return values.every((value, index) => bytes[index] === value);
}

function ascii(bytes: Uint8Array, start: number, end: number) {
  return String.fromCharCode(...bytes.slice(start, end));
}

function validSignature(bytes: Uint8Array, mimeType: string) {
  if (mimeType === "image/png") return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47]);
  if (mimeType === "image/jpeg") return startsWith(bytes, [0xff, 0xd8, 0xff]);
  if (mimeType === "image/webp") return ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP";
  if (mimeType === "application/pdf") return ascii(bytes, 0, 4) === "%PDF";
  if (mimeType === "video/mp4" || mimeType === "video/quicktime" || mimeType === "audio/mp4") {
    return ascii(bytes, 4, 8) === "ftyp";
  }
  if (mimeType === "audio/ogg") return ascii(bytes, 0, 4) === "OggS";
  if (mimeType === "audio/mpeg") return ascii(bytes, 0, 3) === "ID3" || (bytes[0] === 0xff && (bytes[1] ?? 0) >= 0xe0);
  if (mimeType === "audio/wav") return ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WAVE";
  if (mimeType === "audio/webm") return startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3]);
  if (mimeType === "audio/aac") return (bytes[0] === 0xff && (bytes[1] ?? 0) >= 0xf0) || ascii(bytes, 0, 4) === "ADIF";
  return false;
}

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/quicktime": "mp4",
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
  "audio/webm": "webm",
  "audio/aac": "aac",
  "application/pdf": "pdf",
};

export function mp4DurationSeconds(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  function scan(start: number, end: number): number | null {
    let offset = start;
    while (offset + 8 <= end) {
      const size = view.getUint32(offset);
      if (size < 8 || offset + size > end) return null;
      const type = ascii(bytes, offset + 4, offset + 8);
      if (type === "moov") return scan(offset + 8, offset + size);
      if (type === "mvhd") {
        const version = bytes[offset + 8];
        const base = offset + (version === 1 ? 28 : 20);
        if (base + (version === 1 ? 12 : 8) > offset + size) return null;
        const scale = view.getUint32(base);
        const duration = version === 1 ? Number(view.getBigUint64(base + 4)) : view.getUint32(base + 4);
        return scale > 0 && duration > 0 ? duration / scale : null;
      }
      offset += size;
    }
    return null;
  }
  return scan(0, bytes.length);
}

export function parseMediaDataUrl(
  dataUrl: string,
  expected: IncomingMediaKind | "document",
): ParsedMedia {
  const match = /^data:([^;]+)(?:;[^;]*)?;base64,([a-zA-Z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match?.[1] || !match[2]) throw new Error("Não conseguimos ler esse arquivo. Tente outro formato.");
  const mimeType = match[1].toLowerCase();
  const allowed = expected === "image"
    ? ["image/png", "image/jpeg", "image/webp"]
    : expected === "audio"
      ? ["audio/ogg", "audio/mpeg", "audio/mp4", "audio/wav", "audio/webm", "audio/aac"]
      : expected === "video"
        ? ["video/mp4", "video/quicktime"]
        : ["application/pdf", "image/png", "image/jpeg", "image/webp"];
  if (!allowed.includes(mimeType)) throw new Error("Esse formato de arquivo não é suportado.");
  const bytes = base64Bytes(match[2]);
  const limit = expected === "image"
    ? MEDIA_LIMITS.imageBytes
    : expected === "audio"
      ? MEDIA_LIMITS.audioBytes
      : expected === "video"
        ? MEDIA_LIMITS.videoBytes
        : MEDIA_LIMITS.documentBytes;
  if (bytes.length < 4) throw new Error("O arquivo está vazio ou incompleto.");
  if (bytes.length > limit) {
    const mb = Math.floor(limit / 1024 / 1024);
    throw new Error(`O arquivo deve ter no máximo ${mb} MB.`);
  }
  if (!validSignature(bytes, mimeType)) {
    throw new Error("O conteúdo do arquivo não corresponde ao formato informado.");
  }
  if (expected === "video") {
    const seconds = mp4DurationSeconds(bytes);
    if (seconds === null) throw new Error("Não conseguimos verificar a duração do vídeo. Envie outro arquivo MP4.");
    if (seconds > MEDIA_LIMITS.videoSeconds) throw new Error(`O vídeo deve ter no máximo ${MEDIA_LIMITS.videoSeconds} segundos.`);
  }
  return { bytes, mimeType, extension: EXTENSIONS[mimeType] ?? "bin", sizeBytes: bytes.length };
}

export function blobToDataUrl(bytes: Uint8Array, mimeType: string) {
  return `data:${mimeType};base64,${Buffer.from(bytes).toString("base64")}`;
}
