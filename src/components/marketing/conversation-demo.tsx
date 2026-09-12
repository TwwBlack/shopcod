import { BadgeCheck, TrendingUp, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";

const messages = [
  { from: "customer", text: "Oi! Vi o anúncio de vocês. Quanto custa a cadeira ergonômica?" },
  {
    from: "ai",
    text: "Oi, tudo bem? Sou a Ana, da Móveis Duarte 🙂 A Cadeira Ergonômica Pro está R$ 1.290,00 à vista. Você quer para uso em casa ou no escritório?",
  },
  { from: "customer", text: "Pra home office. Vocês entregam em Campinas?" },
  {
    from: "ai",
    text: "Entregamos sim, em até 5 dias úteis. Para home office ela é ótima: apoio lombar regulável e garantia de 3 anos. Quer que eu envie o link para finalizar?",
  },
  { from: "customer", text: "Pode mandar." },
];

export function ConversationDemo() {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="surface-panel overflow-hidden">
        <div className="flex items-center justify-between border-b bg-surface px-4 py-3">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-9 place-items-center rounded-full bg-accent text-sm font-semibold text-accent-foreground"
            >
              MC
            </span>
            <div>
              <p className="text-sm font-semibold">Marina Costa</p>
              <p className="text-xs text-muted-foreground">Atendimento por WhatsApp</p>
            </div>
          </div>
          <Badge variant="secondary" className="gap-1">
            <BadgeCheck className="size-3" aria-hidden="true" /> Vendedor de IA ativo
          </Badge>
        </div>

        <ol className="space-y-3 p-4">
          {messages.map((message, index) => (
            <li
              key={index}
              className={message.from === "ai" ? "flex justify-end" : "flex justify-start"}
            >
              <p
                className={
                  message.from === "ai"
                    ? "max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground"
                    : "max-w-[85%] rounded-2xl rounded-bl-sm bg-secondary px-4 py-2.5 text-sm text-secondary-foreground"
                }
              >
                <span className="sr-only">
                  {message.from === "ai" ? "Vendedor de IA:" : "Cliente:"}
                </span>
                {message.text}
              </p>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <div className="surface-panel p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="size-4" aria-hidden="true" />
            <span className="text-xs font-medium uppercase tracking-wide">Lead</span>
          </div>
          <p className="mt-2 text-sm font-semibold">Marina Costa</p>
          <p className="text-sm text-muted-foreground">Status: Quente</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge variant="outline">interessado</Badge>
            <Badge variant="outline">entrega</Badge>
          </div>
        </div>
        <div className="surface-panel p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <TrendingUp className="size-4" aria-hidden="true" />
            <span className="text-xs font-medium uppercase tracking-wide">Próximo passo</span>
          </div>
          <p className="mt-2 text-sm">Link de pagamento enviado</p>
          <p className="mt-1 text-sm text-muted-foreground">
            A conversa aparece no seu painel com status e histórico.
          </p>
        </div>
      </div>
    </div>
  );
}
