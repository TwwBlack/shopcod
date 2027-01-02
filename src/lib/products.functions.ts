import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { mediaUrlSchema } from "@/lib/media-url";

const listSchema = z.object({
  organizationId: z.string().uuid(),
  search: z.string().max(80).optional(),
  status: z.enum(["active", "draft", "archived", "all"]).default("active"),
});

export const listProducts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => listSchema.parse(data))
  .handler(async ({ data, context }) => {
    let query = context.supabase
      .from("products")
      .select("*")
      .eq("organization_id", data.organizationId)
      .order("created_at", { ascending: false });

    if (data.status !== "all") query = query.eq("status", data.status);
    if (data.search) query = query.ilike("name", `%${data.search}%`);

    const { data: products, error } = await query;
    if (error) throw new Error("Não conseguimos carregar seus produtos.");
    return products;
  });

const productSchema = z.object({
  id: z.string().uuid().optional(),
  organizationId: z.string().uuid(),
  name: z.string().min(2).max(120),
  description: z.string().max(2000).nullable().default(null),
  price_cents: z.number().int().min(0).max(100000000),
  promo_price_cents: z.number().int().min(0).max(100000000).nullable().default(null),
  payment_link: z.string().url().max(500).nullable().default(null),
  price_options: z
    .array(
      z.object({
        label: z.string().trim().min(1, "Dê um nome para cada opção.").max(60),
        price_cents: z.number().int().min(1, "Informe o preço de cada opção.").max(100000000),
        payment_link: z.string().url("Link de pagamento inválido.").max(500).nullable(),
      }),
    )
    .max(10)
    .default([]),
  sku: z.string().max(60).nullable().default(null),
  image_url: mediaUrlSchema.nullable().default(null),
  category: z.string().max(60).nullable().default(null),
  status: z.enum(["active", "draft", "archived"]).default("active"),
  is_available: z.boolean().default(true),
  extra_info: z.string().max(2000).nullable().default(null),
});

export const saveProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => productSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { id, organizationId, ...fields } = data;
    // Com opções, o preço principal passa a ser o menor delas e não há promoção geral.
    if (fields.price_options.length) {
      fields.price_cents = Math.min(...fields.price_options.map((option) => option.price_cents));
      fields.promo_price_cents = null;
    }

    const { requireActiveAccess } = await import("@/lib/access.server");
    await requireActiveAccess(organizationId);

    if (!id) {
      const { assertWithinLimit } = await import("@/lib/entitlements.server");
      await assertWithinLimit(organizationId, "produtos");
    }

    if (id) {
      const { error } = await context.supabase
        .from("products")
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("organization_id", organizationId);
      if (error) throw new Error("Não conseguimos salvar o produto.");
      return { id };
    }

    const { data: created, error } = await context.supabase
      .from("products")
      .insert({ ...fields, organization_id: organizationId })
      .select("id")
      .single();
    if (error || !created) throw new Error("Não conseguimos salvar o produto.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("analytics_events")
      .insert({ name: "product_created", organization_id: organizationId });

    return { id: created.id };
  });

const idSchema = z.object({ id: z.string().uuid(), organizationId: z.string().uuid() });

export const archiveProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("products")
      .update({ status: "archived", updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("organization_id", data.organizationId);
    if (error) throw new Error("Não conseguimos arquivar o produto.");
    return { ok: true };
  });

export const restoreProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("products")
      .update({ status: "active", updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("organization_id", data.organizationId);
    if (error) throw new Error("Não conseguimos restaurar o produto.");
    return { ok: true };
  });

const bulkSchema = z.object({
  organizationId: z.string().uuid(),
  ids: z.array(z.string().uuid()).min(1).max(200),
});

/**
 * Hard-deletes products of the caller's organization. Sales keep product_name and amount
 * (product_id becomes null via FK), so financial history stays intact.
 */
export const deleteProducts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => bulkSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: removed, error } = await context.supabase
      .from("products")
      .delete()
      .in("id", data.ids)
      .eq("organization_id", data.organizationId)
      .select("id,name");
    if (error) throw new Error("Não conseguimos excluir o produto.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("audit_logs").insert({
      organization_id: data.organizationId,
      actor_id: context.userId,
      action: "product.delete",
      entity: "product",
      context: { products: removed ?? [] },
    });
    return { deleted: removed?.length ?? 0 };
  });

export const duplicateProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: product, error } = await context.supabase
      .from("products")
      .select("*")
      .eq("id", data.id)
      .eq("organization_id", data.organizationId)
      .single();
    if (error || !product) throw new Error("Produto não encontrado.");

    const { id, created_at, updated_at, ...rest } = product;
    void id;
    void created_at;
    void updated_at;
    const { error: insertError } = await context.supabase
      .from("products")
      .insert({ ...rest, name: `${product.name} (cópia)`, status: "draft" });
    if (insertError) throw new Error("Não conseguimos duplicar o produto.");
    return { ok: true };
  });

// ============ Cadastro de produtos por foto (IA) ============

const extractSchema = z.object({
  organizationId: z.string().uuid(),
  images: z
    .array(z.string().max(7_000_000).regex(/^data:image\/(png|jpeg|webp);base64,/, "Envie fotos JPG, PNG ou WEBP."))
    .min(1)
    .max(6),
});

export type ExtractedProduct = {
  name: string;
  description: string | null;
  price_cents: number | null;
  category: string | null;
  variations: string | null;
  addons: string | null;
  available: boolean;
  doubtful_fields: string[];
  duplicate_of: string | null;
};

const MENU_PROMPT = `Você lê fotos de cardápios, catálogos ou listas de preços de pequenos negócios brasileiros.
Extraia SOMENTE o que está escrito de forma legível. NUNCA invente produto, preço, descrição, variação ou disponibilidade.
Se um preço estiver ilegível, cortado ou ausente, use null em price e inclua "price" em doubtful.
Se o nome estiver incerto, inclua "name" em doubtful. Se nada for legível, devolva items vazio.
Combos são produtos próprios. Sabores/cores/tamanhos/modelos vão em variations (texto, com preços se houver, ex.: "P R$ 30,00; M R$ 40,00").
Adicionais com preço vão em addons (ex.: "Bacon +R$ 4,00"). Categoria: use os títulos/seções do próprio material.
available=false apenas se o material indicar "esgotado"/"indisponível".
Responda apenas JSON: {"items":[{"name":string,"description":string|null,"price":number|null (em reais, ex 29.9),"category":string|null,"variations":string|null,"addons":string|null,"available":boolean,"doubtful":string[]}],"legible":boolean}`;

function norm(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export const extractMenuProducts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => extractSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: member } = await context.supabase
      .from("organizations").select("id").eq("id", data.organizationId).maybeSingle();
    if (!member) throw new Error("Empresa não encontrada.");
    const { requireActiveAccess } = await import("@/lib/access.server");
    await requireActiveAccess(data.organizationId);
    for (const img of data.images) {
      const size = Math.floor(((img.split(",")[1] ?? "").length * 3) / 4);
      if (size > 5 * 1024 * 1024) throw new Error("Cada foto deve ter no máximo 5 MB.");
    }

    const { getEntitlements } = await import("@/lib/entitlements.server");
    const ent = await getEntitlements(data.organizationId);
    const max = ent.limits["mensagens_ia"];
    if (max != null && (ent.usage["mensagens_ia"] ?? 0) + data.images.length > max)
      throw new Error("Suas mensagens de IA deste mês acabaram. Faça upgrade do plano.");
    const { generateVisionJson, AIProviderNotConfiguredError } = await import("@/lib/ai/provider.server");
    let result: Awaited<ReturnType<typeof generateVisionJson>>;
    try {
      result = await generateVisionJson(MENU_PROMPT, data.images);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("usage_records").insert({ organization_id: data.organizationId, metric: "ai_respostas", quantity: data.images.length });
    } catch (e) {
      if (e instanceof AIProviderNotConfiguredError)
        throw new Error("A leitura por IA ainda não está ativada na plataforma. Fale com o suporte.");
      throw e;
    }

    const parsed = result.json as { items?: unknown[]; legible?: boolean };
    const { data: existing } = await context.supabase
      .from("products").select("name").eq("organization_id", data.organizationId);
    const existingNames = new Map((existing ?? []).map((p) => [norm(p.name), p.name]));
    const seen = new Set<string>();

    const items: ExtractedProduct[] = [];
    for (const raw of (parsed.items ?? []).slice(0, 150)) {
      const r = raw as Record<string, unknown>;
      const name = typeof r["name"] === "string" ? r["name"].trim().slice(0, 120) : "";
      if (name.length < 2) continue;
      const doubtful = Array.isArray(r["doubtful"]) ? r["doubtful"].filter((x): x is string => typeof x === "string") : [];
      const price = typeof r["price"] === "number" && r["price"] >= 0 && r["price"] < 1_000_000 ? Math.round(r["price"] * 100) : null;
      if (price === null && !doubtful.includes("price")) doubtful.push("price");
      const key = norm(name);
      const str = (k: string, max: number) => (typeof r[k] === "string" && (r[k] as string).trim() ? (r[k] as string).trim().slice(0, max) : null);
      items.push({
        name,
        description: str("description", 2000),
        price_cents: price,
        category: str("category", 60),
        variations: str("variations", 1000),
        addons: str("addons", 1000),
        available: r["available"] !== false,
        doubtful_fields: doubtful,
        duplicate_of: existingNames.get(key) ?? (seen.has(key) ? "repetido nesta leitura" : null),
      });
      seen.add(key);
    }

    {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("audit_logs").insert({
        organization_id: data.organizationId, actor_id: context.userId,
        action: "product.ai_extract", entity: "product",
        context: { images: data.images.length, items: items.length, provider: result.provider },
      });
    }

    return { items, legible: parsed.legible !== false && items.length > 0 };
  });

const extractedBulkSchema = z.object({
  organizationId: z.string().uuid(),
  items: z.array(z.object({
    name: z.string().trim().min(2).max(120),
    description: z.string().max(2000).nullable(),
    price_cents: z.number().int().min(0).max(100000000),
    category: z.string().max(60).nullable(),
    variations: z.string().max(1000).nullable(),
    addons: z.string().max(1000).nullable(),
    available: z.boolean(),
  })).min(1).max(150),
});

export const saveExtractedProducts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => extractedBulkSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { requireActiveAccess } = await import("@/lib/access.server");
    await requireActiveAccess(data.organizationId);
    const { getEntitlements } = await import("@/lib/entitlements.server");
    const ent = await getEntitlements(data.organizationId);
    const limit = Number(ent.limits["produtos"] ?? 0);
    const used = Number(ent.usage["produtos"] ?? 0);
    if (limit > 0 && used + data.items.length > limit)
      throw new Error(`Seu plano permite ${limit} produtos e você já tem ${used}. Desmarque alguns ou faça upgrade.`);

    const rows = data.items.map((i) => ({
      organization_id: data.organizationId,
      name: i.name,
      description: i.description,
      price_cents: i.price_cents,
      category: i.category,
      is_available: i.available,
      status: "active" as const,
      extra_info: [i.variations ? `Variações: ${i.variations}` : null, i.addons ? `Adicionais: ${i.addons}` : null].filter(Boolean).join("\n") || null,
    }));
    const { error } = await context.supabase.from("products").insert(rows);
    if (error) throw new Error("Não conseguimos salvar os produtos.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("audit_logs").insert({
      organization_id: data.organizationId, actor_id: context.userId,
      action: "product.ai_import", entity: "product", context: { count: rows.length },
    });
    return { saved: rows.length };
  });
