import {
  createAdminClient,
  formatDistanceShort,
  sendExpoPushChunks,
  speciesSpanish,
  verifyWebhookSecret,
  type ExpoPushMessage,
} from '../_shared/expoPush.ts';

interface RecipientRow {
  user_id: string;
  device_token_id: string;
  expo_push_token: string;
  pet_name: string | null;
  species: string;
  color: string;
  approx_area: string;
  matched_zone_label: string;
  approx_distance_meters: number;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  const authError = verifyWebhookSecret(req);
  if (authError) return authError;

  try {
    const body = await req.json();
    const record = body?.record;
    const reportId: string | undefined = body?.report_id ?? record?.id;

    if (!reportId) {
      return new Response(JSON.stringify({ error: 'Falta report_id.' }), { status: 400 });
    }

    // Si proviene de un Webhook, ignorar de inmediato reportes que no sean 'lost' activos
    if (record && (record.report_type !== 'lost' || record.status === 'closed' || record.status === 'reunited')) {
      return new Response(JSON.stringify({ skipped: true, reason: 'No es un reporte perdido activo.' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const admin = createAdminClient();

    const { data: recipientsRaw, error: rpcError } = await admin.rpc(
      'find_lost_pet_alert_recipients',
      { p_report_id: reportId },
    );

    if (rpcError) {
      throw new Error(`RPC error: ${rpcError.message}`);
    }

    const recipients = (recipientsRaw ?? []) as RecipientRow[];
    if (recipients.length === 0) {
      return new Response(JSON.stringify({ sent: 0, message: 'Sin destinatarios en radio.' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Reservar filas en `notifications` ANTES de enviar (idempotencia anti-duplicados)
    const pendingRows: { id: string; recipient: RecipientRow }[] = [];
    for (const recipient of recipients) {
      const { data: inserted, error: insertError } = await admin
        .from('notifications')
        .insert({
          user_id: recipient.user_id,
          device_token_id: recipient.device_token_id,
          pet_report_id: reportId,
          sighting_id: null,
          notification_type: 'lost_nearby',
          status: 'pending',
        })
        .select('id')
        .single();

      // Si choca con el índice único parcial (reintento concurrente), omitir sin reenviar
      if (insertError || !inserted) continue;
      pendingRows.push({ id: inserted.id, recipient });
    }

    if (pendingRows.length === 0) {
      return new Response(JSON.stringify({ sent: 0, message: 'Alertas ya registradas.' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const messages: ExpoPushMessage[] = pendingRows.map(({ recipient }) => {
      const name = recipient.pet_name?.trim()
        ? recipient.pet_name.trim()
        : `${speciesSpanish(recipient.species)} perdido`;
      const dist = formatDistanceShort(recipient.approx_distance_meters);
      return {
        to: recipient.expo_push_token,
        title: `🚨 ¡Se perdió ${name} cerca de ${recipient.matched_zone_label}!`,
        body: `${speciesSpanish(recipient.species)} (${recipient.color}) ${dist} · ${recipient.approx_area}`,
        sound: 'default',
        priority: 'high',
        channelId: 'lost-pets',
        data: {
          type: 'lost_nearby',
          reportId,
        },
      };
    });

    const tickets = await sendExpoPushChunks(messages);
    let sentCount = 0;
    let invalidCount = 0;

    for (let i = 0; i < pendingRows.length; i += 1) {
      const { id: notifId, recipient } = pendingRows[i];
      const ticket = tickets[i];
      const nowIso = new Date().toISOString();

      if (ticket?.status === 'ok') {
        sentCount += 1;
        await admin
          .from('notifications')
          .update({
            status: 'sent',
            expo_ticket_id: ticket.id ?? null,
            sent_at: nowIso,
          })
          .eq('id', notifId);
      } else {
        const errorCode = ticket?.details?.error ?? 'UnknownError';
        const isInvalidToken = errorCode === 'DeviceNotRegistered';
        if (isInvalidToken) {
          invalidCount += 1;
          await admin
            .from('device_tokens')
            .update({ is_active: false })
            .eq('id', recipient.device_token_id);
        }

        await admin
          .from('notifications')
          .update({
            status: isInvalidToken ? 'invalid_token' : 'failed',
            error_code: errorCode,
          })
          .eq('id', notifId);
      }
    }

    return new Response(
      JSON.stringify({
        reportId,
        matched: recipients.length,
        sent: sentCount,
        invalidTokens: invalidCount,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Error interno' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
});
