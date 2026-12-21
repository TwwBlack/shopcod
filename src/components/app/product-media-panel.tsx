import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { listProductMedia, saveProductMedia, removeProductMedia } from '@/lib/product-media.functions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ConfirmDialog } from '@/components/app/confirm-dialog';
export function ProductMediaPanel({ organizationId, productId }: { organizationId: string; productId: string }) {
 const list = useServerFn(listProductMedia); const save = useServerFn(saveProductMedia); const remove = useServerFn(removeProductMedia); const qc = useQueryClient();
 const [kind,setKind] = useState<'image'|'video'|'menu'|'price_table'|'catalog'>('image');
 const [description,setDescription] = useState(''); const [order,setOrder] = useState(0); const [file,setFile] = useState<File|null>(null); const [target,setTarget] = useState<string|null>(null);
 const key = ['product-media',organizationId,productId];
 const rows = useQuery({ queryKey:key,queryFn:() => list({data:{organizationId,productId}}) });
 const upload = useMutation({ mutationFn:async () => {
  if (!file) throw new Error('Escolha um arquivo.');
  const dataUrl = await new Promise<string>((resolve,reject) => { const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(new Error('Não conseguimos ler o arquivo.'));r.readAsDataURL(file); });
  return save({data:{organizationId,productId,kind,description,sortOrder:order,dataUrl}});
 },onSuccess:()=>{setFile(null);void qc.invalidateQueries({queryKey:key});} });
 const deletion = useMutation({mutationFn:(id:string)=>remove({data:{organizationId,productId,id}}),onSuccess:()=>{setTarget(null);void qc.invalidateQueries({queryKey:key});}});
 return <section className="space-y-3 rounded-lg border border-border p-3">
  <h3 className="font-medium">Mídias do catálogo</h3><p className="text-xs text-muted-foreground">Arquivos reais para o vendedor enviar quando o cliente pedir. Fotos até 5 MB, documentos até 10 MB e vídeos até 16 MB e 60 segundos.</p>
  <Label htmlFor="catalogKind">Tipo de arquivo</Label><select id="catalogKind" className="w-full rounded-md border border-input bg-background p-2 text-sm" value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="image">Foto</option><option value="video">Vídeo</option><option value="menu">Cardápio</option><option value="price_table">Tabela de preços</option><option value="catalog">Catálogo</option></select>
  <Label htmlFor="catalogDescription">Descrição do arquivo</Label><Input id="catalogDescription" value={description} maxLength={300} onChange={e=>setDescription(e.target.value)} />
  <Label htmlFor="catalogOrder">Ordem de envio</Label><Input id="catalogOrder" type="number" min={0} max={999} value={order} onChange={e=>setOrder(Number(e.target.value))}/>
  <Label htmlFor="catalogFile">Arquivo do catálogo</Label><Input id="catalogFile" type="file" accept={kind==='video'?'video/mp4,video/quicktime':kind==='image'?'image/png,image/jpeg,image/webp':'application/pdf,image/png,image/jpeg,image/webp'} onChange={e=>setFile(e.target.files?.[0]??null)}/>
  <Button type="button" variant="outline" disabled={!file||upload.isPending} onClick={()=>upload.mutate()}>{upload.isPending?'Salvando arquivo…':'Adicionar arquivo'}</Button>
  {upload.error||deletion.error?<p role="alert" className="text-sm text-destructive">{(upload.error??deletion.error)?.message}</p>:null}
  {rows.isError?<p role="alert">Não conseguimos carregar os arquivos.</p>:null}
  <ul className="space-y-2">{rows.data?.map(row=><li key={row.id} className="min-w-0 rounded-md bg-muted/30 p-2">
   <p className="break-words text-sm">{row.description||'Arquivo do produto'} · ordem {row.sort_order}</p>
   {row.url&&row.mime_type.startsWith('image/')?<img src={row.url} alt={row.description||'Mídia do produto'} width={240} height={160} loading="lazy" className="h-40 w-full rounded-md object-contain"/>:row.url&&row.kind==='video'?<video src={row.url} controls preload="none" className="h-40 w-full"/>:row.url?<a href={row.url} target="_blank" rel="noreferrer" className="text-sm text-primary underline">Abrir documento</a>:null}
   <Button type="button" size="sm" variant="ghost" onClick={()=>setTarget(row.id)}>Remover arquivo</Button>
  </li>)}</ul>
  <ConfirmDialog open={Boolean(target)} onOpenChange={v=>!v&&setTarget(null)} title="Remover arquivo?" description="O vendedor deixará de enviar este arquivo. Você pode cadastrar outro depois." confirmLabel="Remover arquivo" destructive pending={deletion.isPending} onConfirm={()=>target&&deletion.mutate(target)}/>
 </section>;
}
