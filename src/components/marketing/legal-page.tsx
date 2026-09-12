import { MarketingShell, PageHero } from "@/components/marketing/marketing-shell";

export type LegalSection = { title: string; paragraphs: string[] };

export function LegalPage({
  title,
  description,
  sections,
}: {
  title: string;
  description: string;
  sections: LegalSection[];
}) {
  return (
    <MarketingShell>
      <PageHero eyebrow="Documento" title={title} description={description} />
      <section className="container-page py-14 md:py-20">
        <div className="surface-panel mx-auto max-w-3xl p-6 md:p-10">
          <p className="text-sm text-muted-foreground">
            Este é um documento base, preparado para ser substituído pela versão final revisada por
            um advogado. Ele descreve as práticas do produto e não constitui garantia de
            conformidade legal.
          </p>
          <div className="mt-8 space-y-8">
            {sections.map((section) => (
              <article key={section.title}>
                <h2 className="font-display text-lg font-semibold">{section.title}</h2>
                {section.paragraphs.map((paragraph, index) => (
                  <p key={index} className="mt-2 text-sm text-muted-foreground">
                    {paragraph}
                  </p>
                ))}
              </article>
            ))}
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
