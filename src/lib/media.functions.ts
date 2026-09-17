import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const uploadSchema = z.object({
  organizationId: z.string().uuid(),
  entity: z.enum(["product", "agent", "lead", "profile"]),
  entityId: z.string().uuid(),
  dataUrl: z.string().max(8_000_000),
});

function parseDataUrl(dataUrl: string) {
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
  const contentType = match?.[1];
  const base64 = match?.[2];
  if (!contentType || !base64) throw new Error("Escolha uma imagem PNG, JPG, WEBP ou GIF.");
  const buffer = Buffer.from(base64, "base64");
  if (buffer.byteLength > 5 * 1024 * 1024) throw new Error("A imagem deve ter no máximo 5 MB.");
  return { contentType, buffer, extension: (contentType.split("/")[1] ?? "jpg").replace("jpeg", "jpg") };
}

export const uploadMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => uploadSchema.parse(data))
  .handler(async ({ data, context }) => {
    const parsed = parseDataUrl(data.dataUrl);
    const table =
      data.entity === "product"
        ? ("products" as const)
        : data.entity === "agent"
          ? ("ai_agents" as const)
          : data.entity === "lead"
            ? ("leads" as const)
            : ("profiles" as const);
    if (data.entity === "profile") {
      if (data.entityId !== context.userId) throw new Error("Você só pode alterar a sua própria foto.");
      const { data: ownedProfile } = await context.supabase
        .from("profiles")
        .select("id")
        .eq("id", data.entityId)
        .maybeSingle();
      if (!ownedProfile) throw new Error("Registro não encontrado.");
    } else {
      const orgTable = table as "products" | "ai_agents" | "leads";
      const { data: owned } = await context.supabase
        .from(orgTable)
        .select("id")
        .eq("id", data.entityId)
        .eq("organization_id", data.organizationId)
        .maybeSingle();
      if (!owned) throw new Error("Registro não encontrado.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = `${data.organizationId}/${data.entity}/${data.entityId}.${parsed.extension}`;
    const { error: uploadError } = await supabaseAdmin.storage
      .from("shopcod-media")
      .upload(path, parsed.buffer, { contentType: parsed.contentType, upsert: true });
    if (uploadError) throw new Error("Não conseguimos salvar a imagem.");

    // The bucket is private, so images are served through our own media route.
    const mediaUrl = `/api/public/media/${path}?v=${Date.now()}`;
    const column = data.entity === "product" ? "image_url" : "avatar_url";
    const update = supabaseAdmin
      .from(table)
      .update({ [column]: mediaUrl, updated_at: new Date().toISOString() } as never)
      .eq("id", data.entityId);
    const { error } =
      data.entity === "profile"
        ? await update
        : await update.eq("organization_id" as never, data.organizationId);
    if (error) throw new Error("Não conseguimos vincular a imagem.");
    return { url: mediaUrl };
  });

export const removeMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ organizationId: z.string().uuid(), entity: z.enum(["product", "agent", "lead"]), entityId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const table = data.entity === "product" ? "products" : data.entity === "agent" ? "ai_agents" : "leads";
    const { error } = await context.supabase
      .from(table)
      .update({ [data.entity === "product" ? "image_url" : "avatar_url"]: null, updated_at: new Date().toISOString() } as never)
      .eq("id", data.entityId)
      .eq("organization_id", data.organizationId);
    if (error) throw new Error("Não conseguimos remover a imagem.");
    return { ok: true };
  });
