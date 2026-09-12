import { Link } from "@tanstack/react-router";

import { BrandMark } from "@/components/brand-mark";
import { brand } from "@/config/brand";

const groups = [
  {
    title: "Produto",
    links: [
      { to: "/recursos", label: "Recursos" },
      { to: "/como-funciona", label: "Como funciona" },
      { to: "/precos", label: "Preços" },
      { to: "/faq", label: "Dúvidas" },
    ],
  },
  {
    title: "Conta",
    links: [
      { to: "/cadastro", label: "Criar conta" },
      { to: "/entrar", label: "Entrar" },
    ],
  },
  {
    title: "Legal",
    links: [
      { to: "/termos", label: "Termos de uso" },
      { to: "/privacidade", label: "Política de privacidade" },
      { to: "/cookies", label: "Política de cookies" },
      { to: "/lgpd", label: "LGPD" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t bg-surface">
      <div className="container-page grid gap-10 py-12 md:grid-cols-4">
        <div>
          <BrandMark />
          <p className="mt-3 max-w-xs text-sm text-muted-foreground">
            Um vendedor de IA que atende seus clientes no WhatsApp e organiza suas oportunidades de
            venda.
          </p>
          <p className="mt-3 text-xs text-muted-foreground">{brand.supportEmail}</p>
        </div>
        {groups.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h2 className="text-sm font-semibold">{group.title}</h2>
            <ul className="mt-3 space-y-2">
              {group.links.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t">
        <div className="container-page flex flex-col gap-1 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {brand.company}. Todos os direitos reservados.
          </p>
          <p>Infraestrutura da empresa: {brand.domainNote}</p>
        </div>
      </div>
    </footer>
  );
}
