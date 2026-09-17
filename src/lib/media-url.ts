import { z } from "zod";

/** Accepts absolute URLs and the app's own media path (/api/public/media/...). */
export const mediaUrlSchema = z
  .string()
  .max(500)
  .refine((value) => value.startsWith("/api/public/media/") || /^https?:\/\//.test(value), {
    message: "Endereço de imagem inválido.",
  });
