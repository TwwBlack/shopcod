import assert from "node:assert/strict";
import test from "node:test";

import { parseMediaDataUrl } from "./multimodal.server";

function dataUrl(mime: string, bytes: number[]) {
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}

test("aceita uma imagem PNG com assinatura real", () => {
  const parsed = parseMediaDataUrl(dataUrl("image/png", [0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]), "image");
  assert.equal(parsed.mimeType, "image/png");
  assert.equal(parsed.extension, "png");
});

test("rejeita arquivo de texto disfarçado de imagem", () => {
  assert.throws(() => parseMediaDataUrl(dataUrl("image/png", [72, 101, 108, 108, 111]), "image"), /não corresponde/);
});

test("rejeita formato não suportado", () => {
  assert.throws(() => parseMediaDataUrl(dataUrl("image/gif", [71, 73, 70, 56]), "image"), /não é suportado/);
});

test("rejeita arquivo acima do limite", () => {
  const bytes = new Uint8Array(5 * 1024 * 1024 + 1);
  bytes.set([0x89, 0x50, 0x4e, 0x47]);
  assert.throws(() => parseMediaDataUrl(dataUrl("image/png", Array.from(bytes)), "image"), /no máximo 5 MB/);
});
