import assert from "node:assert/strict";
import test from "node:test";

import {
  baseMimeType,
  detectMediaKind,
  formatBytes,
  validateMediaFile,
  validateVideoDuration,
  visibleMessageText,
} from "./media-validation";

const MB = 1024 * 1024;

test("formata tamanhos em português", () => {
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(2048), "2 KB");
  assert.equal(formatBytes(1.5 * MB), "1,5 MB");
});

test("remove parâmetros do tipo MIME gravado pelo microfone", () => {
  assert.equal(baseMimeType("audio/webm;codecs=opus"), "audio/webm");
  assert.equal(detectMediaKind("audio/webm;codecs=opus"), "audio");
  assert.equal(detectMediaKind("application/zip"), null);
});

test("aceita imagem, áudio e vídeo dentro dos limites", () => {
  assert.equal(validateMediaFile({ size: 5 * MB, type: "image/png" }, "image"), null);
  assert.equal(validateMediaFile({ size: 10 * MB, type: "audio/webm;codecs=opus" }, "audio"), null);
  assert.equal(validateMediaFile({ size: 16 * MB, type: "video/mp4" }, "video"), null);
});

test("rejeita arquivos acima do limite de cada tipo", () => {
  assert.match(validateMediaFile({ size: 5 * MB + 1, type: "image/jpeg" }, "image") ?? "", /limite para imagens é 5 MB/);
  assert.match(validateMediaFile({ size: 10 * MB + 1, type: "audio/mpeg" }, "audio") ?? "", /limite para áudios é 10 MB/);
  assert.match(validateMediaFile({ size: 16 * MB + 1, type: "video/mp4" }, "video") ?? "", /limite para vídeos é 16 MB/);
  assert.match(validateMediaFile({ size: 10 * MB + 1, type: "application/pdf" }, "document") ?? "", /limite para documentos é 10 MB/);
});

test("rejeita formato não aceito e arquivo vazio", () => {
  assert.match(validateMediaFile({ size: 1000, type: "image/gif" }, "image") ?? "", /PNG, JPG ou WebP/);
  assert.match(validateMediaFile({ size: 1000, type: "video/webm" }, "video") ?? "", /MP4 ou MOV/);
  assert.match(validateMediaFile({ size: 1000, type: "text/plain" }, "audio") ?? "", /áudio/);
  assert.match(validateMediaFile({ size: 0, type: "image/png" }, "image") ?? "", /vazio/);
});

test("documentos aceitam PDF e imagens", () => {
  assert.equal(validateMediaFile({ size: MB, type: "application/pdf" }, "document"), null);
  assert.equal(validateMediaFile({ size: MB, type: "image/webp" }, "document"), null);
});

test("valida a duração máxima do vídeo", () => {
  assert.equal(validateVideoDuration(60), null);
  assert.equal(validateVideoDuration(null), null);
  assert.match(validateVideoDuration(61.2) ?? "", /62 segundos.*60 segundos/);
});

test("esconde textos automáticos quando a mídia já aparece", () => {
  assert.equal(visibleMessageText({ content: "Imagem enviada pelo cliente.", hasMedia: true }), "");
  assert.equal(
    visibleMessageText({ content: "Áudio transcrito: oi, quero saber o preço", hasMedia: true, transcription: "oi, quero saber o preço" }),
    "",
  );
  assert.equal(visibleMessageText({ content: "Segue o cardápio", hasMedia: true }), "Segue o cardápio");
  assert.equal(visibleMessageText({ content: "Imagem enviada pelo cliente.", hasMedia: false }), "Imagem enviada pelo cliente.");
});
