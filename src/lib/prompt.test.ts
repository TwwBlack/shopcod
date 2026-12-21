import assert from "node:assert/strict";
import test from "node:test";

import { buildSystemPrompt } from "./ai/prompt.server";

const base = {
  companyName: "Loja Teste",
  agent: {
    name: "Ana",
    role_title: "Vendedora",
    personality: "amigavel",
    objective: "vender",
    greeting: null,
    custom_instructions: null,
    handoff_rules: null,
  },
  knowledge: [],
};

test("catálogo inclui somente produtos ativos e disponíveis no bloco comercial", () => {
  const prompt = buildSystemPrompt({
    ...base,
    business: null,
    products: [
      {
        name: "Cadeira Azul",
        description: "Cadeira para escritório",
        price_cents: 30000,
        promo_price_cents: null,
        payment_link: null,
        is_available: true,
        status: "active",
        category: "Móveis",
      },
      {
        name: "Mesa Arquivada",
        description: null,
        price_cents: 50000,
        promo_price_cents: null,
        payment_link: null,
        is_available: true,
        status: "archived",
        category: null,
      },
      {
        name: "Sofá sem estoque",
        description: null,
        price_cents: 80000,
        promo_price_cents: null,
        payment_link: null,
        is_available: false,
        status: "active",
        category: null,
      },
    ],
  });
  assert.match(prompt, /Cadeira Azul/);
  assert.match(prompt, /PRODUTOS NÃO DISPONÍVEIS OU ARQUIVADOS/);
  assert.match(prompt, /Mesa Arquivada/);
  assert.match(prompt, /Sofá sem estoque/);
  assert.match(prompt, /Não ofereça estes produtos como disponíveis/);
});
