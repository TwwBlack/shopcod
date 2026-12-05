import { createFileRoute, Link } from "@tanstack/react-router";

import { ConversationDemo } from "@/components/marketing/conversation-demo";
import { MarketingShell, PageHero } from "@/components/marketing/marketing-shell";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/como-funciona")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Como funciona o Vendra — do cadastro ao primeiro atendimento" },
      {
        name: "description",
        content:
          "Cadastre seu negócio, adicione produtos, configure o vendedor de IA, teste a conversa e conecte o WhatsApp.",
      },
      { property: "og:title", content: "Como funciona o Vendra" },
      {
        property: "og:description",
        content: "Do cadastro ao primeiro atendimento em poucos minutos.",
      },
    ],
  }),
  component: ComoFunciona,
});

const steps = [
  {
    title: "1. Cadastre seu negócio",
    text: "Nome, categoria e o que você vende. Essas informações orientam todas as respostas do vendedor.",
  },
  {
    title: "2. Adicione seu primeiro produto ou serviço",
    text: "Nome, descrição, preço, disponibilidade e link de pagamento, quando existir.",
  },
  {
    title: "3. Configure seu vendedor",
    text: "Escolha o nome, o tom de voz (profissional, amigável, consultivo ou persuasivo) e o objetivo do atendimento.",
  },
  {
    title: "4. Teste a conversa",
    text: "Converse com seu vendedor em um ambiente de simulação, identificado como teste, antes de qualquer contato real.",
  },
  {
    title: "5. Conecte seu WhatsApp",
    text: "Mostramos exatamente o que é necessário para a conexão oficial. Enquanto não estiver conectado, a tela informa isso com clareza.",
  },
  {
    title: "6. Acompanhe os resultados",
    text: "Conversas, leads e oportunidades ficam organizados no painel, com a opção de assumir o atendimento a qualquer momento.",
  },
];

function ComoFunciona() {
  return (
    <MarketingShell>
      <PageHero
        eyebrow="Como funciona"
        title="Do cadastro ao primeiro atendimento"
        description="Um caminho curto: o objetivo é você ver o vendedor funcionando ainda no primeiro acesso."
      />

      <section className="container-page py-14 md:py-20">
        <ol className="grid gap-4 md:grid-cols-2">
          {steps.map((step) => (
            <li key={step.title} className="surface-panel p-6">
              <h2 className="font-display text-lg font-semibold">{step.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y bg-surface">
        <div className="container-page py-14 md:py-20">
          <h2 className="text-2xl font-semibold md:text-3xl">Exemplo de atendimento</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Uma conversa real começa com uma dúvida simples e termina com um próximo passo claro.
          </p>
          <div className="mt-8">
            <ConversationDemo />
          </div>
        </div>
      </section>

      <section className="container-page py-14 text-center md:py-20">
        <h2 className="text-2xl font-semibold md:text-3xl">Pronto para testar?</h2>
        <Button asChild size="lg" className="mt-6">
          <Link to="/cadastro">Começar grátis</Link>
        </Button>
      </section>
    </MarketingShell>
  );
}
