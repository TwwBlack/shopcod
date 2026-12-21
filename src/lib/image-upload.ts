import { validateProfileImageFile } from "@/lib/profile-image";

/** Validate before reading so rejected files never enter UI state or server payloads. */
export function readImageFile(file: File): Promise<string> {
  validateProfileImageFile(file);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string" || !reader.result.startsWith("data:image/")) {
        reject(new Error("Não conseguimos preparar a imagem. Escolha outro arquivo."));
        return;
      }
      resolve(reader.result);
    };
    reader.onerror = () => reject(new Error("Não conseguimos ler a imagem. Tente novamente."));
    reader.readAsDataURL(file);
  });
}
