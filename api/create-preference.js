/**
 * Vercel Serverless Function — POST /api/create-preference
 * Configurar variables de entorno en Vercel:
 *   MP_ACCESS_TOKEN = tu Access Token de Mercado Pago Developers
 *   PUBLIC_BASE_URL = https://tu-dominio.vercel.app
 */

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const accessToken = (process.env.MP_ACCESS_TOKEN || '').trim();
  if (!accessToken) {
    return res.status(503).json({ error: 'MP_ACCESS_TOKEN no configurado en variables de entorno.' });
  }

  try {
    const {
      bookingId,
      serviceId = '',
      cabinet = 'laser',
      serviceName,
      amount = 5000,
      clientName = 'Cliente',
      clientPhone = '',
      notes = '',
      date = '',
      time = ''
    } = req.body || {};
    const baseUrl = (process.env.PUBLIC_BASE_URL || `https://${req.headers.host}`).replace(/\/$/, '');
    const backBase = `${baseUrl}/index.html`;

    const preference = {
      items: [
        {
          id: String(bookingId || 'MD-0000'),
          title: `Seña Turno — ${serviceName || 'MD Depilación Integral'}`,
          description: `Reserva ${bookingId || ''} · ${date} ${time} hs · MD Depilación Integral`,
          quantity: 1,
          currency_id: 'ARS',
          unit_price: Number(amount)
        }
      ],
      payer: { name: String(clientName) },
      external_reference: String(bookingId || ''),
      notification_url: `${baseUrl}/api/mp-webhook`,
      metadata: {
        booking_id: String(bookingId || ''),
        service_id: String(serviceId),
        cabinet: String(cabinet),
        client_name: String(clientName),
        client_phone: String(clientPhone),
        notes: String(notes),
        date: String(date),
        time: String(time)
      },
      back_urls: {
        success: `${backBase}?mp_status=approved&booking_id=${encodeURIComponent(bookingId || '')}#turnos`,
        pending: `${backBase}?mp_status=pending&booking_id=${encodeURIComponent(bookingId || '')}#turnos`,
        failure: `${backBase}?mp_status=failure&booking_id=${encodeURIComponent(bookingId || '')}#turnos`
      },
      auto_return: 'approved',
      statement_descriptor: 'MD DEPILACION'
    };

    const mpResp = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(preference)
    });

    const data = await mpResp.json();
    if (!mpResp.ok) {
      return res.status(mpResp.status).json({ error: data.message || 'Error en Mercado Pago', details: data });
    }

    const isTest = accessToken.startsWith('TEST-');
    return res.status(200).json({
      id: data.id,
      checkoutUrl: isTest ? (data.sandbox_init_point || data.init_point) : data.init_point,
      mode: isTest ? 'sandbox' : 'production'
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
