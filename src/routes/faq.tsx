import { createFileRoute, Link } from "@tanstack/react-router";

import { MarketingShell, PageHero } from "@/components/marketing/marketing-shell";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "Dúvidas frequentes — Vendra" },
      {
        name: "description",
        content:
          "Como conectar o WhatsApp, período de teste, cobrança, transferência para atendimento humano e segurança dos dados.",
      },
      { property: "og:title", content: "Dúvidas frequentes — Vendra" },
      {
        property: "og:description",
        content: "Respostas diretas sobre teste, cobrança, WhatsApp e segurança.",
      },
    ],
  }),
  component: Faq,
});

const faq = [
  {
    q: "O vendedor funciona 24 horas?",
    a: "Sim. Depois que o atendimento está ativo, ele responde a qualquer hora, inclusive fora do horário comercial.",
  },
  {
    q: "Preciso saber programar?",
    a: "Não. Todo o cadastro é feito por formulários simples: negócio, produtos, tom de voz e objetivo.",
  },
  {
    q: "Como conecto meu WhatsApp?",
    a: "A conexão usa a API oficial do WhatsApp Business. A tela de conexão mostra exatamente o que é necessário e o status real. Enquanto as credenciais não estiverem configuradas, o painel informa 'WhatsApp ainda não configurado' — nunca mostramos uma conexão que não existe.",
  },
  {
    q: "A IA pode transferir para uma pessoa?",
    a: "Pode. Você transfere manualmente ou o vendedor pede ajuda quando não tem certeza. Enquanto estiver em atendimento humano, a IA para de responder.",
  },
  {
    q: "Posso cadastrar vários produtos?",
    a: "Sim. A quantidade depende do plano e o limite fica visível dentro da sua conta.",
  },
  {
    q: "Posso cancelar quando quiser?",
    a: "Sim, direto no painel, em Assinatura. Não há fidelidade nem taxa de cancelamento.",
  },
  {
    q: "Existe período de teste?",
    a: "Sim, 7 dias para configurar e testar seu vendedor antes de assinar.",
  },
  {
    q: "Como funciona a cobrança?",
    a: "A assinatura é recorrente, mensal ou anual, processada pela Cakto. A liberação de acesso é confirmada pelo nosso servidor a cada evento de pagamento.",
  },
  {
    q: "Meus dados ficam seguros?",
    a: "Os dados do seu negócio ficam isolados por conta e o acesso é verificado no servidor. Nenhuma chave ou credencial fica exposta no navegador.",
  },
  {
    q: "Posso mudar de plano?",
    a: "Sim, a qualquer momento. A mudança vale para o próximo ciclo de cobrança.",
  },
  {
    q: "Quais canais são suportados?",
    a: "O foco desta versão é o WhatsApp. Instagram e outros canais estão no plano de evolução, mas ainda não estão disponíveis.",
  },
];

function Faq() {
  return (
    <MarketingShell>
      <PageHero
        eyebrow="Dúvidas"
        title="Perguntas frequentes"
        description="Se algo não estiver aqui, fale com a gente antes de assinar."
      />
      <section className="container-page py-14 md:py-20">
        <Accordion type="single" collapsible className="mx-auto max-w-3xl">
          {faq.map((item, index) => (
            <AccordionItem key={item.q} value={`item-${index}`}>
              <AccordionTrigger className="text-left text-base">{item.q}</AccordionTrigger>
              <AccordionContent className="text-sm text-muted-foreground">{item.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <div className="mt-10 text-center">
          <Button asChild size="lg">
            <Link to="/cadastro">Começar grátis</Link>
          </Button>
        </div>
      </section>
    </MarketingShell>
  );
}
