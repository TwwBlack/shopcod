import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { selectCatalogMedia, type CatalogMedia } from './product-media';
import { mp4DurationSeconds, parseMediaDataUrl } from './multimodal.server';
const products = [{id:'p1',name:'Sofá Aurora',category:'Casa'},{id:'p2',name:'Sofá Estrela',category:'Casa'}];
const media: CatalogMedia[] = [{id:'m1',organization_id:'a',product_id:'p1',category:'Casa',kind:'image',storage_path:'a/catalog/p1/m1.png',description:null,mime_type:'image/png',size_bytes:30,sort_order:1}];
test('foto explícita usa somente o produto e a empresa corretos',()=> { assert.equal(selectCatalogMedia('a','Foto do Sofá Aurora','',products,media)[0]?.id,'m1'); assert.deepEqual(selectCatalogMedia('b','Foto do Sofá Aurora','',products,media),[]); });
test('pedido ambíguo não envia foto de produto aleatório',()=>assert.deepEqual(selectCatalogMedia('a','Tem foto?','Sofá Aurora e Sofá Estrela',products,media),[]));
test('pedido de retorno usa contexto inequívoco',()=>assert.equal(selectCatalogMedia('a','Tem foto?','Quero Sofá Aurora',products,media)[0]?.id,'m1'));
test('tipo pedido não é substituído por foto',()=>assert.deepEqual(selectCatalogMedia('a','Vídeo do Sofá Aurora','',products,media),[]));
function video(seconds:number) { const bytes=Buffer.alloc(56); bytes.writeUInt32BE(16,0);bytes.write('ftyp',4);bytes.writeUInt32BE(40,16);bytes.write('moov',20);bytes.writeUInt32BE(32,24);bytes.write('mvhd',28);bytes.writeUInt32BE(1000,44);bytes.writeUInt32BE(seconds*1000,48);return bytes; }
test('duração do vídeo é conferida no servidor e aceita 60 segundos',()=>{const bytes=video(60);assert.equal(mp4DurationSeconds(bytes),60);assert.equal(parseMediaDataUrl(`data:video/mp4;base64,${bytes.toString('base64')}`,'video').sizeBytes,56);});
test('vídeo maior que 60 segundos é rejeitado',()=>assert.throws(()=>parseMediaDataUrl(`data:video/mp4;base64,${video(61).toString('base64')}`,'video'),/60 segundos/));
test('vídeo sem duração verificável é rejeitado',()=>assert.throws(()=>parseMediaDataUrl(`data:video/mp4;base64,${video(60).subarray(0,16).toString('base64')}`,'video'),/duração/));
