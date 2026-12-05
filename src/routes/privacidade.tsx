import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/marketing/legal-page";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Política de privacidade — Vendra" },
      {
        name: "description",
        content: "Quais dados o Vendra coleta, como são usados, armazenados e como excluí-los.",
      },
      { property: "og:title", content: "Política de privacidade — Vendra" },
      { property: "og:description", content: "Como tratamos os dados da sua empresa e dos seus clientes." },
    ],
  }),
  component: () => (
    <LegalPage
      title="Política de privacidade"
      description="Como tratamos os dados da sua empresa e dos seus clientes."
      sections={[
        {
          title: "Dados que coletamos",
          paragraphs: [
            "Dados de conta: nome, e-mail e informações da empresa cadastradas por você.",
            "Dados de uso: eventos de navegação e uso do produto, usados para melhorar a experiência.",
            "Conteúdo de atendimento: mensagens trocadas nas conversas conduzidas pela plataforma.",
          ],
        },
        {
          title: "Como usamos",
          paragraphs: [
            "Para operar o serviço, gerar respostas do assistente com base nas informações do seu negócio, emitir cobranças e prestar suporte.",
          ],
        },
        {
          title: "Compartilhamento",
          paragraphs: [
            "Compartilhamos dados apenas com fornecedores necessários à operação, como infraestrutura em nuvem, provedores de modelos de IA e processador de pagamentos.",
          ],
        },
        {
          title: "Retenção e exclusão",
          paragraphs: [
            "Você pode solicitar a exclusão da conta e dos dados relacionados. Alguns registros podem ser mantidos por obrigação legal.",
          ],
        },
        {
          title: "Segurança",
          paragraphs: [
            "Os dados de cada empresa são isolados por conta e o acesso é verificado no servidor. Credenciais e chaves ficam apenas no ambiente seguro do servidor.",
          ],
        },
      ]}
    />
  ),
});
