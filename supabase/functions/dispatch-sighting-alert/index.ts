import {
  createAdminClient,
  sendExpoPushChunks,
  verifyWebhookSecret,
  type ExpoPushMessage,
} from '../_shared/expoPush.ts';

interface SightingRecipientRow {
  user_id: string;
  device_token_id: string;
  expo_push_token: string;
  pet_report_id: string;
  pet_name: string | null;
  approx_area: string;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  const authError = verifyWebhookSecret(req);
  if (authError) return authError;

  try {
    const body = await req.json();
    const sightingId: string | undefined = body?.sighting_id ?? body?.record?.id;

    if (!sightingId) {
      return new Response(JSON.stringify({ error: 'Falta sighting_id.' }), { status: 400 });
    }

    const admin = createAdminClient();
    const { data: recipientsRaw, error: rpcError } = await admin.rpc(
      'find_sighting_alert_recipients',
      { p_sighting_id: sightingId },
    );

    if (rpcError) {
      throw new Error(`RPC error: ${rpcError.message}`);
    }

    const recipients = (recipientsRaw ?? []) as SightingRecipientRow[];
    if (recipients.length === 0) {
      return new Response(JSON.stringify({ sent: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const pendingRows: { id: string; recipient: SightingRecipientRow }[] = [];
    for (const recipient of recipients) {
      const { data: inserted, error: insertError } = await admin
        .from('notifications')
        .insert({
          user_id: recipient.user_id,
          device_token_id: recipient.device_token_id,
          pet_report_id: recipient.pet_report_id,
          sighting_id: sightingId,
          notification_type: 'new_sighting',
          status: 'pending',
        })
        .select('id')
        .single();

      if (insertError || !inserted) continue;
      pendingRows.push({ id: inserted.id, recipient });
    }

    const messages: ExpoPushMessage[] = pendingRows.map(({ recipient }) => {
      const name = recipient.pet_name?.trim() || 'tu mascota';
      return {
        to: recipient.expo_push_token,
        title: `👀 ¡Nuevo posible avistamiento de ${name}!`,
        body: `Zona aproximada: ${recipient.approx_area}. Tocá para ver los detalles.`,
        sound: 'default',
        priority: 'high',
        channelId: 'lost-pets',
        data: {
          type: 'new_sighting',
          reportId: recipient.pet_report_id,
          sightingId,
        },
      };
    });

    const tickets = await sendExpoPushChunks(messages);
    let sentCount = 0;

    for (let i = 0; i < pendingRows.length; i += 1) {
      const { id: notifId, recipient } = pendingRows[i];
      const ticket = tickets[i];

      if (ticket?.status === 'ok') {
        sentCount += 1;
        await admin
          .from('notifications')
          .update({
            status: 'sent',
            expo_ticket_id: ticket.id ?? null,
            sent_at: new Date().toISOString(),
          })
          .eq('id', notifId);
      } else {
        const errorCode = ticket?.details?.error ?? 'UnknownError';
        const isInvalid = errorCode === 'DeviceNotRegistered';
        if (isInvalid) {
          await admin
            .from('device_tokens')
            .update({ is_active: false })
            .eq('id', recipient.device_token_id);
        }
        await admin
          .from('notifications')
          .update({
            status: isInvalid ? 'invalid_token' : 'failed',
            error_code: errorCode,
          })
          .eq('id', notifId);
      }
    }

    return new Response(JSON.stringify({ sightingId, sent: sentCount }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Error interno' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
});
