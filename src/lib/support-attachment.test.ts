import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSupportAttachment } from "./support-attachment";

const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
test("prints de suporte aceitam PNG de até 3 MB", () => {
  const image = Buffer.concat([png, Buffer.alloc(3 * 1024 * 1024 - png.length)]);
  assert.equal(parseSupportAttachment({ mime: "image/png", base64: image.toString("base64") }).buffer.byteLength, 3145728);
});
test("prints maiores que 3 MB são rejeitados", () => {
  const image = Buffer.concat([png, Buffer.alloc(3 * 1024 * 1024 + 1 - png.length)]);
  assert.throws(() => parseSupportAttachment({ mime: "image/png", base64: image.toString("base64") }), /3 MB/);
});
test("suporte não aceita arquivos disfarçados de imagem", () => {
  assert.throws(() => parseSupportAttachment({ mime: "image/png", base64: btoa("arquivo inválido") }), /formato/);
});
test("suporte só aceita PNG, JPG e WEBP", () => {
  assert.throws(() => parseSupportAttachment({ mime: "image/gif", base64: btoa("GIF89a") }), /PNG, JPG ou WEBP/);
});