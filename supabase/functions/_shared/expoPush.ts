import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: 'default';
  priority?: 'default' | 'normal' | 'high';
  channelId?: string;
}

export interface ExpoPushTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

export interface ExpoPushReceipt {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

const EXPO_SEND_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
const SEND_CHUNK_SIZE = 100;
const RECEIPT_CHUNK_SIZE = 300;

export function createAdminClient() {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) {
    throw new Error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el entorno.');
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Exige un secreto compartido en el header `x-webhook-secret` (fail-closed)
 * para evitar que terceros disparen alertas masivas llamando a la función.
 */
export function verifyWebhookSecret(req: Request): Response | null {
  const expected = Deno.env.get('WEBHOOK_SECRET');
  if (!expected) {
    return new Response(
      JSON.stringify({ error: 'WEBHOOK_SECRET no está configurado en el servidor.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
  const provided = req.headers.get('x-webhook-secret') ?? '';
  if (!timingSafeEqual(provided, expected)) {
    return new Response(JSON.stringify({ error: 'No autorizado.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return null;
}

function expoHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  const token = Deno.env.get('EXPO_ACCESS_TOKEN');
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function sendExpoPushChunks(
  messages: ExpoPushMessage[],
): Promise<ExpoPushTicket[]> {
  const tickets: ExpoPushTicket[] = [];

  for (let i = 0; i < messages.length; i += SEND_CHUNK_SIZE) {
    const chunk = messages.slice(i, i + SEND_CHUNK_SIZE);
    const res = await fetch(EXPO_SEND_URL, {
      method: 'POST',
      headers: expoHeaders(),
      body: JSON.stringify(chunk),
    });

    if (!res.ok) {
      const errorText = await res.text();
      for (let j = 0; j < chunk.length; j += 1) {
        tickets.push({
          status: 'error',
          message: `HTTP ${res.status}: ${errorText.slice(0, 120)}`,
          details: { error: 'ExpoHttpError' },
        });
      }
      continue;
    }

    const json = (await res.json()) as { data?: ExpoPushTicket[] };
    const chunkTickets = json.data ?? [];
    for (let j = 0; j < chunk.length; j += 1) {
      tickets.push(
        chunkTickets[j] ?? {
          status: 'error',
          message: 'Ticket ausente en la respuesta de Expo',
          details: { error: 'MissingTicket' },
        },
      );
    }
  }

  return tickets;
}

export async function fetchExpoPushReceipts(
  ticketIds: string[],
): Promise<Record<string, ExpoPushReceipt>> {
  const combined: Record<string, ExpoPushReceipt> = {};

  for (let i = 0; i < ticketIds.length; i += RECEIPT_CHUNK_SIZE) {
    const chunk = ticketIds.slice(i, i + RECEIPT_CHUNK_SIZE);
    const res = await fetch(EXPO_RECEIPTS_URL, {
      method: 'POST',
      headers: expoHeaders(),
      body: JSON.stringify({ ids: chunk }),
    });

    if (!res.ok) continue;
    const json = (await res.json()) as { data?: Record<string, ExpoPushReceipt> };
    Object.assign(combined, json.data ?? {});
  }

  return combined;
}

export function formatDistanceShort(meters: number): string {
  if (meters < 1000) return `a ~${Math.max(50, meters)} m`;
  const km = meters / 1000;
  return `a ${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`;
}

export function speciesSpanish(species: string): string {
  if (species === 'dog') return 'Perro';
  if (species === 'cat') return 'Gato';
  return 'Mascota';
}
