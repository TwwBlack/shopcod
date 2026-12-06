import { parseImageDataUrl } from "./profile-image";

export const SUPPORT_ATTACHMENT_MAX_BYTES = 3 * 1024 * 1024;
export function parseSupportAttachment(attachment: { mime: string; base64: string }) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(attachment.mime)) {
    throw new Error("O anexo precisa ser uma imagem PNG, JPG ou WEBP.");
  }
  const image = parseImageDataUrl(`data:${attachment.mime};base64,${attachment.base64}`);
  if (image.buffer.byteLength > SUPPORT_ATTACHMENT_MAX_BYTES) {
    throw new Error("O anexo pode ter no máximo 3 MB.");
  }
  return image;
}