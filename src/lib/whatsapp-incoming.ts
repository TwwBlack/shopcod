export type EvolutionIncomingPayload = { event?: string; instance?: string; data?: { key?: { id?: string; remoteJid?: string; remoteJidAlt?: string; fromMe?: boolean }; pushName?: string; message?: { conversation?: string; extendedTextMessage?: { text?: string }; imageMessage?: { caption?: string }; audioMessage?: { seconds?: number }; videoMessage?: { caption?: string; seconds?: number } } } };
export function evolutionIncoming(payload: EvolutionIncomingPayload) {
 const key = payload.data?.key;
 if (payload.event !== 'messages.upsert' || !key?.id || key.fromMe) return [];
 const jid = key.remoteJid?.endsWith('@lid') ? key.remoteJidAlt : key.remoteJid;
 if (!jid || !jid.endsWith('@s.whatsapp.net')) return [];
 const from = jid.split('@')[0]?.replace(/\D/g,'') ?? '';
 if (from.length < 8 || from.length > 15) return [];
 const m = payload.data?.message;
 const kind = m?.imageMessage ? 'image' as const : m?.audioMessage ? 'audio' as const : m?.videoMessage ? 'video' as const : undefined;
 const text = m?.conversation ?? m?.extendedTextMessage?.text ?? m?.imageMessage?.caption ?? m?.videoMessage?.caption ?? '';
 if (!text && !kind) return [];
 return [{id:key.id,from,text,...(kind?{mediaKind:kind}:{}),...(payload.data?.pushName?{profileName:payload.data.pushName}:{})}];
}

/** Mensagens enviadas pelo próprio número (celular, WhatsApp Web ou o sistema). */
export function evolutionOutgoing(payload: EvolutionIncomingPayload) {
  const key = payload.data?.key;
  if (!key?.fromMe) return [];
  // Reaproveita as mesmas validações de telefone, grupo e tipo das mensagens recebidas.
  return evolutionIncoming({ ...payload, data: { ...payload.data, key: { ...key, fromMe: false } } });
}
