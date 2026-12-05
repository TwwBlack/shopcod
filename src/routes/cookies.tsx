import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/marketing/legal-page";

export const Route = createFileRoute("/cookies")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Política de cookies — Vendra" },
      {
        name: "description",
        content: "Quais cookies e armazenamentos locais o Vendra usa e para quê.",
      },
      { property: "og:title", content: "Política de cookies — Vendra" },
      { property: "og:description", content: "Cookies essenciais e preferências salvas no navegador." },
    ],
  }),
  component: () => (
    <LegalPage
      title="Política de cookies"
      description="O que guardamos no seu navegador e por quê."
      sections={[
        {
          title: "Essenciais",
          paragraphs: [
            "Usados para manter sua sessão ativa e proteger o acesso à conta. Sem eles o produto não funciona.",
          ],
        },
        {
          title: "Preferências",
          paragraphs: [
            "Guardamos sua escolha de aparência (claro, escuro ou seguir o sistema) localmente no navegador.",
          ],
        },
        {
          title: "Medição de uso",
          paragraphs: [
            "Registramos eventos do produto para entender onde as pessoas têm dificuldade. Esses registros são usados de forma agregada.",
          ],
        },
        {
          title: "Como gerenciar",
          paragraphs: [
            "Você pode limpar cookies e dados locais pelas configurações do seu navegador. Isso encerra a sessão e apaga suas preferências.",
          ],
        },
      ]}
    />
  ),
});
