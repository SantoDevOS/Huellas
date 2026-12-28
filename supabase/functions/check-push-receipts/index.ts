import {
  createAdminClient,
  fetchExpoPushReceipts,
  verifyWebhookSecret,
} from '../_shared/expoPush.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  const authError = verifyWebhookSecret(req);
  if (authError) return authError;

  try {
    const admin = createAdminClient();
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();

    const { data: rows, error } = await admin
      .from('notifications')
      .select('id, device_token_id, expo_ticket_id')
      .eq('status', 'sent')
      .not('expo_ticket_id', 'is', null)
      .lte('sent_at', fiveMinutesAgo)
      .limit(300);

    if (error) throw new Error(error.message);
    if (!rows || rows.length === 0) {
      return new Response(JSON.stringify({ checked: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const ticketIds = rows.map((r) => r.expo_ticket_id as string);
    const receipts = await fetchExpoPushReceipts(ticketIds);

    let delivered = 0;
    let invalidated = 0;

    for (const row of rows) {
      const receipt = receipts[row.expo_ticket_id as string];
      if (!receipt) continue;

      if (receipt.status === 'ok') {
        delivered += 1;
        await admin
          .from('notifications')
          .update({ status: 'delivered' })
          .eq('id', row.id);
      } else {
        const errorCode = receipt.details?.error ?? 'UnknownError';
        const isInvalid = errorCode === 'DeviceNotRegistered';
        if (isInvalid) {
          invalidated += 1;
          await admin
            .from('device_tokens')
            .update({ is_active: false })
            .eq('id', row.device_token_id);
        }
        await admin
          .from('notifications')
          .update({
            status: isInvalid ? 'invalid_token' : 'failed',
            error_code: errorCode,
          })
          .eq('id', row.id);
      }
    }

    return new Response(
      JSON.stringify({ checked: rows.length, delivered, invalidated }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Error interno' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
});
