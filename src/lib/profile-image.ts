export const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const PROFILE_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export function validateProfileImageFile(file: { type: string; size: number }) {
  if (!PROFILE_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Escolha uma imagem PNG, JPG, WEBP ou GIF.");
  }
  if (file.size <= 0) throw new Error("A imagem está vazia.");
  if (file.size > PROFILE_IMAGE_MAX_BYTES) throw new Error("A imagem deve ter no máximo 5 MB.");
}

export function parseImageDataUrl(dataUrl: string) {
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/);
  const contentType = match?.[1];
  const base64 = match?.[2];
  if (!contentType || !base64) throw new Error("Escolha uma imagem PNG, JPG, WEBP ou GIF.");
  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    throw new Error("A imagem está inválida. Escolha outro arquivo.");
  }
  const buffer = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  validateProfileImageFile({ type: contentType, size: buffer.byteLength });
  const starts = (...bytes: number[]) => bytes.every((byte, index) => buffer[index] === byte);
  const text = (start: number, end: number) => String.fromCharCode(...buffer.slice(start, end));
  const valid =
    (contentType === "image/png" && starts(137, 80, 78, 71, 13, 10, 26, 10)) ||
    (contentType === "image/jpeg" && starts(255, 216, 255)) ||
    (contentType === "image/gif" && ["GIF87a", "GIF89a"].includes(text(0, 6))) ||
    (contentType === "image/webp" && text(0, 4) === "RIFF" && text(8, 12) === "WEBP");
  if (!valid) throw new Error("O conteúdo do arquivo não corresponde ao formato da imagem.");
  return { contentType, buffer, extension: contentType.split("/")[1]?.replace("jpeg", "jpg") ?? "jpg" };
}

/** Only a stored upload belonging to this user can be displayed as their photo. */
export function profileImagePath(url: string | null, userId: string): string | null {
  if (!url?.startsWith("/api/public/media/")) return null;
  const path = url.slice("/api/public/media/".length).split("?")[0];
  if (!path) return null;
  const match = path.match(/^([0-9a-f-]{36})\/profile\/([0-9a-f-]{36})\.(png|jpg|webp|gif)$/i);
  return match?.[2]?.toLowerCase() === userId.toLowerCase() ? path : null;
}