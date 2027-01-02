import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { evolutionIncoming, evolutionOutgoing } from './whatsapp-incoming';
const key={id:'external-1',remoteJid:'5511999999999@s.whatsapp.net'};
test('áudio recebido preserva identidade e tipo',()=>{const m=evolutionIncoming({event:'messages.upsert',data:{key,message:{audioMessage:{seconds:3}}}})[0];assert.equal(m?.from,'5511999999999');assert.equal(m?.mediaKind,'audio');assert.equal(m?.id,'external-1');});
test('imagem mantém legenda',()=>assert.equal(evolutionIncoming({event:'messages.upsert',data:{key,message:{imageMessage:{caption:'É este modelo?'}}}})[0]?.text,'É este modelo?'));
test('vídeo é encaminhado ao processamento real',()=>assert.equal(evolutionIncoming({event:'messages.upsert',data:{key,message:{videoMessage:{seconds:10}}}})[0]?.mediaKind,'video'));
test('grupos, envio próprio e identificador LID sem telefone não viram clientes',()=>{for(const k of [{...key,remoteJid:'123@g.us'},{...key,fromMe:true},{...key,remoteJid:'123@lid'}])assert.deepEqual(evolutionIncoming({event:'messages.upsert',data:{key:k,message:{conversation:'Olá'}}}),[]);});
test('LID usa somente telefone alternativo confirmado',()=>assert.equal(evolutionIncoming({event:'messages.upsert',data:{key:{...key,remoteJid:'123@lid',remoteJidAlt:key.remoteJid},message:{conversation:'Olá'}}})[0]?.from,'5511999999999'));

test('envio próprio é reconhecido como saída',()=>{const p={event:'messages.upsert',data:{key:{...key,fromMe:true},message:{conversation:'Oi'}}};assert.equal(evolutionOutgoing(p)[0]?.text,'Oi');assert.deepEqual(evolutionIncoming(p),[]);});
