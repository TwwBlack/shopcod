import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
const scope = z.object({ organizationId: z.string().uuid(), productId: z.string().uuid() });
export const listProductMedia = createServerFn({ method: 'GET' })
 .middleware([requireSupabaseAuth]).inputValidator((d: unknown) => scope.parse(d))
 .handler(async ({ data, context }) => {
  const { data: rows, error } = await context.supabase.from('product_media').select('*').eq('organization_id', data.organizationId).eq('product_id', data.productId).order('sort_order').order('id').limit(100);
  if (error) throw new Error('Não conseguimos carregar os arquivos.');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const result = [];
  for (const row of rows ?? []) {
   const { data: signed } = await supabaseAdmin.storage.from('shopcod-media').createSignedUrl(row.storage_path, 300);
   result.push({ ...row, url: signed?.signedUrl ?? null });
  }
  return result;
 });
export const saveProductMedia = createServerFn({ method: 'POST' })
 .middleware([requireSupabaseAuth]).inputValidator((d: unknown) => scope.extend({ kind: z.enum(['image','video','menu','price_table','catalog']), description: z.string().trim().max(300), sortOrder: z.number().int().min(0).max(999), dataUrl: z.string().max(23_000_000) }).parse(d))
 .handler(async ({ data, context }) => {
  const { data: product } = await context.supabase.from('products').select('id,category').eq('id', data.productId).eq('organization_id', data.organizationId).maybeSingle();
  if (!product) throw new Error('Produto não encontrado.');
  const { requireActiveAccess } = await import('@/lib/access.server');
  await requireActiveAccess(data.organizationId);
  const { getEntitlements } = await import('@/lib/entitlements.server');
  if (!(await getEntitlements(data.organizationId)).capabilities.includes('midias_catalogo')) throw new Error('Seu plano não permite mídias do catálogo.');
  const { parseMediaDataUrl } = await import('@/lib/multimodal.server');
  const parsed = parseMediaDataUrl(data.dataUrl, data.kind === 'image' || data.kind === 'video' ? data.kind : 'document');
  const path = `${data.organizationId}/catalog/${data.productId}/${crypto.randomUUID()}.${parsed.extension}`;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { error: uploadError } = await supabaseAdmin.storage.from('shopcod-media').upload(path, parsed.bytes, { contentType: parsed.mimeType });
  if (uploadError) throw new Error('Não conseguimos salvar o arquivo.');
  const { error } = await context.supabase.from('product_media').insert({ organization_id: data.organizationId, product_id: product.id, category: product.category, kind: data.kind, description: data.description || null, sort_order: data.sortOrder, storage_path: path, mime_type: parsed.mimeType, size_bytes: parsed.sizeBytes });
  if (error) { await supabaseAdmin.storage.from('shopcod-media').remove([path]); throw new Error('Não conseguimos vincular o arquivo ao produto.'); }
  return { ok: true };
 });
export const removeProductMedia = createServerFn({ method: 'POST' })
 .middleware([requireSupabaseAuth]).inputValidator((d: unknown) => scope.extend({ id: z.string().uuid() }).parse(d))
 .handler(async ({ data, context }) => {
  const { requireActiveAccess } = await import('@/lib/access.server');
  await requireActiveAccess(data.organizationId);
  const { data: row } = await context.supabase.from('product_media').select('id,storage_path').eq('id', data.id).eq('product_id', data.productId).eq('organization_id', data.organizationId).maybeSingle();
  if (!row) throw new Error('Arquivo não encontrado.');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { error: storageError } = await supabaseAdmin.storage.from('shopcod-media').remove([row.storage_path]);
  if (storageError) throw new Error('Não conseguimos remover o arquivo.');
  const { error } = await context.supabase.from('product_media').delete().eq('id', row.id).eq('organization_id', data.organizationId);
  if (error) throw new Error('Não conseguimos remover o registro do arquivo.');
  return { ok: true };
 });

export const reorderProductMedia = createServerFn({ method: 'POST' })
 .middleware([requireSupabaseAuth]).inputValidator((d: unknown) => scope.extend({
  order: z.array(z.string().uuid()).min(1).max(100),
 }).parse(d))
 .handler(async ({ data, context }) => {
  const { requireActiveAccess } = await import('@/lib/access.server');
  await requireActiveAccess(data.organizationId);

  const { data: rows, error } = await context.supabase
    .from('product_media')
    .select('id')
    .eq('organization_id', data.organizationId)
    .eq('product_id', data.productId);
  if (error) throw new Error('Não conseguimos verificar os arquivos.');

  const savedIds = new Set((rows ?? []).map((row) => row.id));
  if (data.order.length !== savedIds.size || data.order.some((id) => !savedIds.has(id))) {
    throw new Error('A ordem contém arquivos inválidos.');
  }

  for (let index = 0; index < data.order.length; index += 1) {
    const { error: updateError } = await context.supabase
      .from('product_media')
      .update({ sort_order: index })
      .eq('id', data.order[index])
      .eq('organization_id', data.organizationId)
      .eq('product_id', data.productId);
    if (updateError) throw new Error('Não conseguimos atualizar a ordem dos arquivos.');
  }
  return { ok: true };
 });
