/**
 * Vercel Serverless Function — /api/bookings (GET, POST, PATCH)
 * Conecta con la tabla `bookings` de Supabase usando SUPABASE_URL y SUPABASE_KEY.
 */

function toDb(b) {
  const row = {};
  if (b.id !== undefined) row.id = b.id;
  if (b.date !== undefined) row.date = b.date;
  if (b.time !== undefined) row.time = b.time;
  if (b.serviceId !== undefined) row.service_id = b.serviceId;
  if (b.cabinet !== undefined) row.cabinet = b.cabinet;
  if (b.clientName !== undefined) row.client_name = b.clientName;
  if (b.clientPhone !== undefined) row.client_phone = b.clientPhone;
  if (b.notes !== undefined) row.notes = b.notes;
  if (b.status !== undefined) row.status = b.status;
  if (b.professional !== undefined) row.professional = b.professional;
  if (b.depositPaid !== undefined) row.deposit_paid = b.depositPaid;
  if (b.source !== undefined) row.source = b.source;
  if (b.paymentId !== undefined) row.payment_id = b.paymentId;
  return row;
}

function fromDb(r) {
  return {
    id: r.id,
    date: r.date,
    time: r.time,
    serviceId: r.service_id,
    cabinet: r.cabinet,
    clientName: r.client_name,
    clientPhone: r.client_phone,
    notes: r.notes || '',
    status: r.status,
    professional: r.professional || 'Sin asignar',
    depositPaid: Boolean(r.deposit_paid),
    source: r.source || 'web',
    paymentId: r.payment_id || null,
    createdAt: r.created_at
  };
}

export default async function handler(req, res) {
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = (process.env.SUPABASE_KEY || '').trim();
  if (!url || !key) {
    return res.status(503).json({ configured: false, error: 'Supabase no configurado en variables de entorno.' });
  }

  const headers = {
    apikey: key,
    ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}),
    'Content-Type': 'application/json',
    Prefer: 'return=representation'
  };

  try {
    if (req.method === 'GET') {
      const r = await fetch(`${url}/rest/v1/bookings?select=*&order=date.asc,time.asc`, { headers });
      const data = await r.json();
      if (!r.ok) return res.status(r.status).json({ error: data.message || 'Error leyendo turnos' });
      return res.status(200).json({ configured: true, bookings: Array.isArray(data) ? data.map(fromDb) : [] });
    }

    if (req.method === 'POST') {
      const body = req.body || {};
      const r = await fetch(`${url}/rest/v1/bookings?on_conflict=id`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(toDb(body))
      });
      const data = await r.json();
      if (!r.ok) return res.status(r.status).json({ error: data.message || 'Error guardando turno' });
      const saved = Array.isArray(data) && data[0] ? fromDb(data[0]) : body;
      return res.status(200).json({ booking: saved });
    }

    if (req.method === 'PATCH') {
      const body = req.body || {};
      if (!body.id) return res.status(400).json({ error: 'Falta id del turno' });
      const patch = toDb(body);
      delete patch.id;
      const r = await fetch(`${url}/rest/v1/bookings?id=eq.${encodeURIComponent(body.id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(patch)
      });
      const data = await r.json();
      if (!r.ok) return res.status(r.status).json({ error: data.message || 'Error actualizando turno' });
      const saved = Array.isArray(data) && data[0] ? fromDb(data[0]) : body;
      return res.status(200).json({ booking: saved });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
