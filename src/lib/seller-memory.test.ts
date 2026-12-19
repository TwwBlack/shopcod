import assert from "node:assert/strict";
import test from "node:test";

import {
  buildAdaptiveInstruction,
  deriveCommunicationPreferences,
  detectMediaRequest,
  resolveAdaptiveMode,
  shouldRefreshSummary,
} from "./seller-memory";

test("Start não recebe adaptação mesmo quando a ativação é solicitada", () => {
  assert.equal(resolveAdaptiveMode(["memoria_conversas"], true), "off");
});

test("Pro recebe adaptação e Scale recebe a versão aprimorada", () => {
  assert.equal(resolveAdaptiveMode(["vendedor_adaptativo"], true), "pro");
  assert.equal(resolveAdaptiveMode(["vendedor_adaptativo", "vendedor_adaptativo_aprimorado"], true), "scale");
});

test("adaptação desativada não altera a comunicação", () => {
  assert.equal(resolveAdaptiveMode(["vendedor_adaptativo"], false), "off");
  assert.equal(buildAdaptiveInstruction("off", {}), "");
});

test("cliente direto gera preferência de resposta curta, sem rótulo permanente", () => {
  const preferences = deriveCommunicationPreferences(["Tem cinza?", "Qual o preço?", "Valeu"]);
  assert.equal(preferences.response_length, "curta");
  assert.equal(preferences.pace, "direto");
});

test("perguntas técnicas aumentam somente o detalhamento da comunicação", () => {
  const preferences = deriveCommunicationPreferences(["Quais as dimensões e o material desse modelo?"]);
  assert.equal(preferences.detail_level, "tecnico");
});

test("resumo é atualizado em lotes para evitar uma chamada de IA por mensagem", () => {
  assert.equal(shouldRefreshSummary(15, 8), false);
  assert.equal(shouldRefreshSummary(16, 8), true);
});

test("pedidos de mídia distinguem foto, vídeo, cardápio e tabela", () => {
  assert.equal(detectMediaRequest("Tem foto desse sofá?"), "image");
  assert.equal(detectMediaRequest("Pode mandar o cardápio?"), "menu");
  assert.equal(detectMediaRequest("Quero a tabela de preços"), "price_table");
  assert.equal(detectMediaRequest("Tem vídeo de demonstração?"), "video");
  assert.equal(detectMediaRequest("Qual o preço?"), null);
});
