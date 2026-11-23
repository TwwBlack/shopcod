import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlarmClock,
  ArrowRight,
  BarChart3,
  BotMessageSquare,
  Clock,
  HeartHandshake,
  ListChecks,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
} from "lucide-react";

import { ConversationDemo } from "@/components/marketing/conversation-demo";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import { PricingSection } from "@/components/marketing/pricing-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { brand } from "@/config/brand";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vendra — Seu vendedor de IA no WhatsApp" },
      {
        name: "description",
        content:
          "O Vendra atende seus clientes no WhatsApp, responde dúvidas, recomenda produtos e organiza seus leads. Teste grátis por 7 dias.",
      },
      { property: "og:title", content: "Vendra — Seu vendedor de IA no WhatsApp" },
      {
        property: "og:description",
        content:
          "Atenda seus clientes, responda dúvidas e transforme mais conversas em oportunidades de venda.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

const problems = [
  "Você demora para responder e o cliente compra de outro lugar.",
  "Você recebe mensagens enquanto está trabalhando, dormindo ou ocupado.",
  "Seu WhatsApp está cheio de conversas que nunca viraram venda.",
  "Você perde tempo respondendo as mesmas perguntas todos os dias.",
];

const steps = [
  { title: "Cadastre seu negócio", text: "Conte o que você vende e como sua empresa funciona." },
  { title: "Configure seu vendedor", text: "Escolha nome, tom de voz e objetivo do atendimento." },
  { title: "Conecte seu WhatsApp", text: "Siga o passo a passo da conexão oficial do WhatsApp." },
  { title: "Deixe a IA atender", text: "Acompanhe as conversas e assuma quando quiser." },
];

const benefits = [
  { Icon: Clock, title: "Resposta rápida", text: "Seu cliente recebe atenção nos primeiros segundos." },
  { Icon: AlarmClock, title: "Disponível 24/7", text: "Fora do horário comercial o atendimento continua." },
  { Icon: ListChecks, title: "Leads organizados", text: "Cada conversa vira um lead com status e etiquetas." },
  { Icon: UserRoundCheck, title: "Qualificação", text: "A IA entende a intenção antes de você entrar." },
  { Icon: MessagesSquare, title: "Menos repetição", text: "Perguntas frequentes deixam de consumir seu dia." },
  { Icon: BarChart3, title: "Visão do que acontece", text: "Você vê o que gerou oportunidade de venda." },
];

function Home() {
  return (
    <MarketingShell>
      <section className="border-b bg-surface">
        <div className="container-page grid gap-10 py-14 md:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center">
          <div>
            <Badge variant="secondary" className="gap-1.5">
              <Sparkles className="size-3.5" aria-hidden="true" /> Feito para pequenos negócios do
              Brasil
            </Badge>
            <h1 className="mt-4 text-4xl font-semibold md:text-6xl">{brand.tagline}</h1>
            <p className="mt-5 max-w-xl text-base text-muted-foreground md:text-lg">
              {brand.subtitle}
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/cadastro">
                  Começar grátis <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/como-funciona">Ver como funciona</Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              7 dias grátis. Sem cartão para começar. Cancele quando quiser.
            </p>
          </div>
          <ConversationDemo />
        </div>
      </section>

      <section className="container-page py-16 md:py-24">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-semibold md:text-4xl">
              O problema não é falta de cliente. É falta de tempo.
            </h2>
            <p className="mt-4 text-muted-foreground">
              Quem vende pelo WhatsApp perde oportunidade por um motivo simples: ninguém consegue
              responder todo mundo, o tempo todo, do mesmo jeito.
            </p>
          </div>
          <ul className="space-y-3">
            {problems.map((problem) => (
              <li key={problem} className="surface-panel p-4 text-sm">
                {problem}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-y bg-surface">
        <div className="container-page py-16 md:py-24">
          <h2 className="max-w-2xl text-2xl font-semibold md:text-4xl">
            Um vendedor treinado com as informações do seu negócio
          </h2>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            O Vendra não é um robô de respostas prontas. Ele usa o que você cadastrou — produtos,
            preços, horários, políticas — para conduzir a conversa até o próximo passo.
          </p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                Icon: BotMessageSquare,
                title: "Entende a intenção",
                text: "Identifica quem está só olhando e quem quer comprar agora.",
              },
              {
                Icon: HeartHandshake,
                title: "Conduz sem pressionar",
                text: "Recomenda o produto certo, responde objeções e sugere o próximo passo.",
              },
              {
                Icon: ShieldCheck,
                title: "Não inventa informação",
                text: "Sem preço, prazo ou estoque inventado. Na dúvida, chama você.",
              },
            ].map(({ Icon, title, text }) => (
              <article key={title} className="surface-panel p-6">
                <Icon className="size-5 text-primary" aria-hidden="true" />
                <h3 className="mt-3 font-display text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page py-16 md:py-24">
        <h2 className="text-2xl font-semibold md:text-4xl">Como funciona</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.title} className="surface-panel p-6">
              <span className="grid size-8 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {index + 1}
              </span>
              <h3 className="mt-3 font-display text-base font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8">
          <Button asChild variant="outline">
            <Link to="/como-funciona">Ver o passo a passo completo</Link>
          </Button>
        </div>
      </section>

      <section className="border-y bg-surface">
        <div className="container-page py-16 md:py-24">
          <h2 className="text-2xl font-semibold md:text-4xl">O que muda no seu dia</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {benefits.map(({ Icon, title, text }) => (
              <article key={title} className="surface-panel p-5">
                <Icon className="size-5 text-primary" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{text}</p>
              </article>
            ))}
          </div>
          <p className="mt-6 text-sm text-muted-foreground">
            O Vendra ajuda a aumentar suas oportunidades de venda. Nenhuma ferramenta garante
            resultado — o que garantimos é atendimento rápido e organizado.
          </p>
        </div>
      </section>

      <PricingSection compact />

      <section className="border-t bg-surface">
        <div className="container-page py-16 text-center md:py-24">
          <h2 className="mx-auto max-w-2xl text-2xl font-semibold md:text-4xl">
            Seu WhatsApp pode continuar sendo apenas um canal de mensagens. Ou pode virar seu
            vendedor mais disponível.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
            Configure seu vendedor de IA e veja como ele pode atender seus clientes.
          </p>
          <Button asChild size="lg" className="mt-7">
            <Link to="/cadastro">Começar grátis</Link>
          </Button>
        </div>
      </section>
    </MarketingShell>
  );
}
