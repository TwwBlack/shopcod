import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
  sku: z.string().max(60).nullable().default(null),
  image_url: z.string().url().max(500).nullable().default(null),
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

    const { requireActiveAccess } = await import("@/lib/access.server");
    await requireActiveAccess(organizationId);

    if (!id) {
      const { data: plan } = await context.supabase
        .from("subscriptions")
        .select("plans(limits)")
        .eq("organization_id", organizationId)
        .maybeSingle();
      const limit = Number(
        ((plan?.plans as { limits?: Record<string, number> } | null)?.limits?.["produtos"]) ?? 0,
      );
      const { count } = await context.supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId)
        .neq("status", "archived");
      if (limit > 0 && (count ?? 0) >= limit) {
        throw new Error(
          `Você chegou ao limite de ${limit} produtos do seu plano. Faça upgrade para cadastrar mais.`,
        );
      }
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
      .update({ status: "archived" })
      .eq("id", data.id)
      .eq("organization_id", data.organizationId);
    if (error) throw new Error("Não conseguimos arquivar o produto.");
    return { ok: true };
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("products")
      .delete()
      .eq("id", data.id)
      .eq("organization_id", data.organizationId);
    if (error) throw new Error("Não conseguimos excluir o produto.");
    return { ok: true };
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
