import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseImageDataUrl } from "@/lib/profile-image";

const uploadSchema = z.object({
  organizationId: z.string().uuid(),
  entity: z.enum(["product", "agent", "lead", "profile"]),
  entityId: z.string().uuid(),
  dataUrl: z.string().max(8_000_000),
});

export const uploadMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => uploadSchema.parse(data))
  .handler(async ({ data, context }) => {
    const parsed = parseImageDataUrl(data.dataUrl);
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
      const { data: membership } = await context.supabase
        .from("organization_members")
        .select("organization_id")
        .eq("user_id", context.userId)
        .eq("organization_id", data.organizationId)
        .maybeSingle();
      if (!membership) throw new Error("Você não tem acesso a esta empresa.");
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
    if (data.entity === "profile") {
      const { signProfilePhoto } = await import("@/lib/profile-media.server");
      const signedUrl = await signProfilePhoto(supabaseAdmin, mediaUrl, context.userId);
      if (!signedUrl) throw new Error("A foto foi salva, mas não conseguimos abri-la agora. Atualize a página.");
      return { url: signedUrl };
    }
    return { url: mediaUrl };
  });

export const getMyProfilePhoto = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: profile, error } = await context.supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", context.userId)
      .maybeSingle();
    if (error) throw new Error("Não conseguimos carregar sua foto.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { signProfilePhoto } = await import("@/lib/profile-media.server");
    return signProfilePhoto(supabaseAdmin, profile?.avatar_url ?? null, context.userId);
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
