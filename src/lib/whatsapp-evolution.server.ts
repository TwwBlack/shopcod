export type EvolutionQrCode = {
  base64?: string;
  code?: string;
  pairingCode?: string;
  count?: number;
};

export type EvolutionConnectionStatus = "open" | "connecting" | "close" | "refused" | "unknown";

type EvolutionResponse = {
  instance?: {
    instanceName?: string;
    instanceId?: string;
    status?: EvolutionConnectionStatus;
    state?: EvolutionConnectionStatus;
  };
  hash?: string;
  qrcode?: EvolutionQrCode;
  base64?: string;
  code?: string;
  pairingCode?: string;
  count?: number;
  error?: boolean;
  message?: string;
};

function getConfig() {
  const baseUrl = process.env["EVOLUTION_API_URL"]?.replace(/\/$/, "");
  const apiKey = process.env["EVOLUTION_API_KEY"];
  const webhookSecret = process.env["EVOLUTION_WEBHOOK_SECRET"];
  if (!baseUrl || !apiKey || !webhookSecret) {
    throw new Error("Integração Evolution API não configurada.");
  }
  return { baseUrl, apiKey, webhookSecret };
}

function webhookUrl() {
  return (
    process.env["EVOLUTION_WEBHOOK_URL"] ??
    "https://shopcod.lovable.app/api/public/webhooks/evolution"
  );
}

async function evolutionFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { baseUrl, apiKey } = getConfig();
  const response = await fetch(`${baseUrl}/${path.replace(/^\//, "")}`, {
    ...init,
    headers: {
      apikey: apiKey,
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const body = await response.text();
  let payload: unknown = null;
  try {
    payload = body ? JSON.parse(body) : null;
  } catch {
    payload = body;
  }
  if (!response.ok) {
    console.error(`[evolution] ${response.status}`, typeof payload === "string" ? payload.slice(0, 500) : payload);
    throw new Error("A conexão com o provedor de WhatsApp falhou.");
  }
  return payload as T;
}

function extractQrCode(response: EvolutionResponse): EvolutionQrCode | null {
  const qr = response.qrcode ?? response;
  if (!qr.base64 && !qr.code && !qr.pairingCode) return null;
  return {
    ...(qr.base64 ? { base64: qr.base64 } : {}),
    ...(qr.code ? { code: qr.code } : {}),
    ...(qr.pairingCode ? { pairingCode: qr.pairingCode } : {}),
    ...(qr.count !== undefined ? { count: qr.count } : {}),
  };
}

export async function createEvolutionConnection(organizationId: string, instanceName: string) {
  const response = await evolutionFetch<EvolutionResponse>("instance/create", {
    method: "POST",
    body: JSON.stringify({
      instanceName,
      qrcode: true,
      integration: "WHATSAPP-BAILEYS",
      webhook: {
        enabled: true,
        url: webhookUrl(),
        events: ["QRCODE_UPDATED", "CONNECTION_UPDATE", "MESSAGES_UPSERT"],
        byEvents: false,
        base64: false,
        headers: { "x-vendra-webhook-secret": process.env["EVOLUTION_WEBHOOK_SECRET"]! },
      },
    }),
  });
  return {
    instanceId: response.instance?.instanceId ?? null,
    instanceName: response.instance?.instanceName ?? instanceName,
    token: response.hash ?? null,
    status: response.instance?.status ?? response.instance?.state ?? "connecting",
    qrCode: extractQrCode(response),
    response,
  };
}

export async function connectEvolutionInstance(instanceName: string) {
  const response = await evolutionFetch<EvolutionResponse>(`instance/connect/${encodeURIComponent(instanceName)}`);
  return {
    status: response.instance?.status ?? response.instance?.state ?? "connecting",
    qrCode: extractQrCode(response),
    response,
  };
}

export async function getEvolutionConnectionStatus(instanceName: string) {
  const response = await evolutionFetch<EvolutionResponse>(
    `instance/connectionState/${encodeURIComponent(instanceName)}`,
  );
  return {
    status: response.instance?.state ?? response.instance?.status ?? "unknown",
    response,
  };
}

export async function logoutEvolutionInstance(instanceName: string) {
  return evolutionFetch<EvolutionResponse>(`instance/logout/${encodeURIComponent(instanceName)}`, {
    method: "DELETE",
  });
}

export async function deleteEvolutionInstance(instanceName: string) {
  return evolutionFetch<EvolutionResponse>(`instance/delete/${encodeURIComponent(instanceName)}`, {
    method: "DELETE",
  });
}

export async function sendEvolutionText(instanceName: string, to: string, text: string) {
  return evolutionFetch(`message/sendText/${encodeURIComponent(instanceName)}`, {
    method: "POST",
    body: JSON.stringify({ number: to.replace(/\D/g, ""), text, linkPreview: false }),
  });
}

export async function sendEvolutionMedia(instanceName: string, to: string, media: { mimeType: string; dataUrl: string; fileName: string; caption: string }) {
  return evolutionFetch<{ key?: { id?: string } }>(`message/sendMedia/${encodeURIComponent(instanceName)}`, {
    method: 'POST',
    body: JSON.stringify({ number: to.replace(/\D/g, ''), mediatype: media.mimeType.startsWith('image/') ? 'image' : media.mimeType.startsWith('video/') ? 'video' : 'document', mimetype: media.mimeType, caption: media.caption, media: media.dataUrl.split(',')[1], fileName: media.fileName }),
  });
}

export async function downloadEvolutionMedia(instanceName: string, messageId: string) {
  const result = await evolutionFetch<{ base64?: string; mimetype?: string }>(`chat/getBase64FromMediaMessage/${encodeURIComponent(instanceName)}`, { method: 'POST', body: JSON.stringify({ message: { key: { id: messageId } }, convertToMp4: false }) });
  if (!result.base64 || !result.mimetype) throw new Error('Não conseguimos recuperar a mídia do WhatsApp.');
  return result.base64.startsWith('data:') ? result.base64 : `data:${result.mimetype};base64,${result.base64}`;
}
