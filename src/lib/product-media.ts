import { detectMediaRequest, normalizeSearchText } from './seller-memory';
export type CatalogMedia = { id: string; organization_id: string; product_id: string | null; category: string | null; kind: string; storage_path: string; description: string | null; mime_type: string; size_bytes: number; sort_order: number };
export function selectCatalogMedia(organizationId: string, request: string, context: string, products: { id: string; name: string; category: string | null }[], media: CatalogMedia[]) {
  const kind = detectMediaRequest(request);
  if (!kind) return [];
  const explicit = products.filter(p => normalizeSearchText(request).includes(normalizeSearchText(p.name)));
  const matches = explicit.length ? explicit : products.filter(p => normalizeSearchText(context).includes(normalizeSearchText(p.name)));
  const product = matches.length === 1 ? matches[0] : undefined;
  return media.filter(m => m.organization_id === organizationId && m.kind === kind && (
    product ? m.product_id === product.id || (!m.product_id && (!m.category || m.category === product.category)) :
      !m.product_id && !m.category && kind !== 'image' && kind !== 'video'
  )).sort((a,b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id)).slice(0, 3);
}
