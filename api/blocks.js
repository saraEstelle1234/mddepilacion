/**
 * Vercel Serverless Function — /api/blocks (GET, POST, DELETE)
 * Conecta con la tabla `blocks` de Supabase.
 */

export default async function handler(req, res) {
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = (process.env.SUPABASE_KEY || '').trim();
  if (!url || !key) {
    return res.status(503).json({ configured: false, error: 'Supabase no configurado.' });
  }

  const headers = {
    apikey: key,
    ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}),
    'Content-Type': 'application/json',
    Prefer: 'return=representation'
  };

  try {
    if (req.method === 'GET') {
      const r = await fetch(`${url}/rest/v1/blocks?select=*&order=date.asc`, { headers });
      const data = await r.json();
      if (!r.ok) return res.status(r.status).json({ error: data.message || 'Error leyendo bloqueos' });
      return res.status(200).json({ configured: true, blocks: Array.isArray(data) ? data : [] });
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      const r = await fetch(`${url}/rest/v1/blocks`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          id: b.id,
          date: b.date,
          time: b.time || 'ALL',
          cabinet: b.cabinet || 'ALL',
          reason: b.reason || 'Agenda cerrada'
        })
      });
      const data = await r.json();
      if (!r.ok) return res.status(r.status).json({ error: data.message || 'Error guardando bloqueo' });
      return res.status(200).json({ block: Array.isArray(data) && data[0] ? data[0] : b });
    }

    if (req.method === 'DELETE') {
      const id = req.query.id || (req.body && req.body.id);
      if (!id) return res.status(400).json({ error: 'Falta id' });
      const r = await fetch(`${url}/rest/v1/blocks?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers
      });
      if (!r.ok) return res.status(r.status).json({ error: 'Error eliminando bloqueo' });
      return res.status(200).json({ deleted: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
