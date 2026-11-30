/**
 * Vercel Serverless Function — POST /api/mp-webhook
 * Recibe notificaciones automáticas de Mercado Pago cuando un pago se aprueba,
 * verifica el pago real contra la API de Mercado Pago y guarda el turno en Supabase
 * incluso si la clienta cerró el celular antes de volver a la web.
 */

export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(200).json({ ok: true });
  }

  const mpToken = (process.env.MP_ACCESS_TOKEN || '').trim();
  const sbUrl = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const sbKey = (process.env.SUPABASE_KEY || '').trim();

  if (!mpToken || !sbUrl || !sbKey) {
    return res.status(200).json({ ok: false, reason: 'missing_env' });
  }

  try {
    const body = req.body || {};
    const query = req.query || {};

    // Soportar tanto Webhooks v2 ({ type: 'payment', data: { id } }) como IPN (?topic=payment&id=...)
    const topic = body.type || body.topic || query.type || query.topic || '';
    const paymentId =
      (body.data && body.data.id) ||
      query['data.id'] ||
      query.id ||
      null;

    if (!paymentId || (topic && topic !== 'payment')) {
      return res.status(200).json({ ignored: true });
    }

    // 1. Verificar el estado real del pago directamente con Mercado Pago
    const payRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${mpToken}` }
    });
    const payment = await payRes.json();

    if (!payRes.ok || payment.status !== 'approved') {
      return res.status(200).json({ processed: false, status: payment.status || 'unknown' });
    }

    // 2. Recuperar los datos del turno guardados en metadata de la preferencia
    const m = payment.metadata || {};
    const bookingId = m.booking_id || payment.external_reference;
    if (!bookingId || !m.date || !m.time || !m.service_id) {
      return res.status(200).json({ processed: false, reason: 'missing_metadata' });
    }

    // 3. Guardar (upsert) en Supabase como seña_pagada sin duplicar
    const row = {
      id: String(bookingId),
      date: String(m.date),
      time: String(m.time),
      service_id: String(m.service_id),
      cabinet: String(m.cabinet || 'laser'),
      client_name: String(m.client_name || 'Cliente Web'),
      client_phone: String(m.client_phone || ''),
      notes: String(m.notes || ''),
      status: 'seña_pagada',
      professional: 'Sin asignar',
      deposit_paid: true,
      source: 'web',
      payment_id: String(payment.id)
    };

    const sbHeaders = {
      apikey: sbKey,
      ...(sbKey.startsWith('eyJ') ? { Authorization: `Bearer ${sbKey}` } : {}),
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=representation'
    };

    const sbRes = await fetch(`${sbUrl}/rest/v1/bookings?on_conflict=id`, {
      method: 'POST',
      headers: sbHeaders,
      body: JSON.stringify(row)
    });

    return res.status(200).json({
      processed: sbRes.ok,
      bookingId,
      paymentId: String(payment.id)
    });
  } catch (err) {
    // Siempre responder 200/500 limpio para Mercado Pago
    return res.status(200).json({ processed: false, error: err.message });
  }
}
