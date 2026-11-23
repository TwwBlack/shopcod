import { test } from "node:test";
import assert from "node:assert/strict";
import { parseImageDataUrl, profileImagePath, validateProfileImageFile } from "./profile-image";

test("as fotos aceitam PNG, JPG, WEBP e GIF, mas não SVG ou outros formatos", () => {
  for (const type of ["image/png", "image/jpeg", "image/webp", "image/gif"]) {
    assert.doesNotThrow(() => validateProfileImageFile({ type, size: 100 }));
  }
  assert.throws(() => validateProfileImageFile({ type: "image/svg+xml", size: 100 }));
  assert.throws(() => validateProfileImageFile({ type: "text/html", size: 100 }));
});

test("o tamanho máximo da foto é 5 MB e arquivos vazios são recusados", () => {
  assert.doesNotThrow(() => validateProfileImageFile({ type: "image/png", size: 5 * 1024 * 1024 }));
  assert.throws(() => validateProfileImageFile({ type: "image/png", size: 5 * 1024 * 1024 + 1 }));
  assert.throws(() => validateProfileImageFile({ type: "image/png", size: 0 }));
});

test("o servidor recusa conteúdo disfarçado de imagem", () => {
  const fake = btoa("<html>not an image</html>");
  assert.throws(() => parseImageDataUrl(`data:image/png;base64,${fake}`));
  assert.throws(() => parseImageDataUrl("data:image/png;base64,a"));
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDPsAAAAASUVORK5CYII=";
  assert.equal(parseImageDataUrl(`data:image/png;base64,${png}`).contentType, "image/png");
  assert.throws(() => parseImageDataUrl(`data:image/jpeg;base64,${png}`));
});

test("a foto deve vir do upload do próprio usuário, nunca de outra pessoa ou site", () => {
  const org = "00000000-0000-4000-8000-000000000001";
  const user = "00000000-0000-4000-8000-000000000002";
  const other = "00000000-0000-4000-8000-000000000003";
  const path = `${org}/profile/${user}.png`;
  assert.equal(profileImagePath(`/api/public/media/${path}?v=123`, user), path);
  assert.equal(profileImagePath(`/api/public/media/${path}`, other), null);
  assert.equal(profileImagePath("https://example.com/photo.png", user), null);
  assert.equal(profileImagePath(`/api/public/media/${org}/product/${user}.png`, user), null);
  assert.equal(profileImagePath(`/api/public/media/../profile/${user}.png`, user), null);
});