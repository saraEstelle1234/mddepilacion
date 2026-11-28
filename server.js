/**
 * MD Depilación Integral — Servidor Local + Integración Mercado Pago Checkout Pro
 * Sin dependencias externas (usa módulos nativos de Node.js).
 *
 * Uso:
 *   1. Copiá .env.example a .env y pegá tu MP_ACCESS_TOKEN de Mercado Pago Developers.
 *   2. Ejecutá: node server.js
 *   3. Abrí http://localhost:3000 (y http://localhost:3000/admin.html para el panel).
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

// Cargar variables desde .env si existe
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv();

const PORT = Number(process.env.PORT || 3000);
const MP_ACCESS_TOKEN = (process.env.MP_ACCESS_TOKEN || '').trim();
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

function mpRequest(method, apiPath, payload) {
  return new Promise((resolve, reject) => {
    const bodyStr = payload ? JSON.stringify(payload) : null;
    const req = https.request(
      {
        hostname: 'api.mercadopago.com',
        path: apiPath,
        method,
        headers: {
          Authorization: `Bearer ${MP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
          ...(bodyStr ? { 'Content-Length': Buffer.byteLength(bodyStr) } : {})
        }
      },
      res => {
        let data = '';
        res.on('data', chunk => (data += chunk));
        res.on('end', () => {
          try {
            const parsed = data ? JSON.parse(data) : {};
            resolve({ status: res.statusCode, data: parsed });
          } catch {
            resolve({ status: res.statusCode, data: { raw: data } });
          }
        });
      }
    );
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host}`);
  const pathname = urlObj.pathname;

  // Estado de configuración de Mercado Pago
  if (req.method === 'GET' && pathname === '/api/mp-config') {
    const isTest = MP_ACCESS_TOKEN.startsWith('TEST-');
    return sendJson(res, 200, {
      configured: Boolean(MP_ACCESS_TOKEN),
      mode: !MP_ACCESS_TOKEN ? 'unconfigured' : isTest ? 'sandbox' : 'production'
    });
  }

  // Crear preferencia de Checkout Pro para la seña de $5.000
  if (req.method === 'POST' && pathname === '/api/create-preference') {
    if (!MP_ACCESS_TOKEN) {
      return sendJson(res, 503, {
        error: 'MP_ACCESS_TOKEN no está configurado en .env'
      });
    }

    try {
      const body = await readBody(req);
      const bookingId = String(body.bookingId || 'MD-0000');
      const serviceName = String(body.serviceName || 'Turno MD Depilación Integral');
      const amount = Number(body.amount || 5000);
      const clientName = String(body.clientName || 'Cliente');
      const date = String(body.date || '');
      const time = String(body.time || '');

      const isLocal = PUBLIC_BASE_URL.includes('localhost') || PUBLIC_BASE_URL.includes('127.0.0.1');
      const backBase = `${PUBLIC_BASE_URL}/index.html`;

      const preference = {
        items: [
          {
            id: bookingId,
            title: `Seña Turno — ${serviceName}`,
            description: `Reserva ${bookingId} · ${date} ${time} hs · MD Depilación Integral`,
            quantity: 1,
            currency_id: 'ARS',
            unit_price: amount
          }
        ],
        payer: {
          name: clientName
        },
        external_reference: bookingId,
        back_urls: {
          success: `${backBase}?mp_status=approved&booking_id=${encodeURIComponent(bookingId)}#turnos`,
          pending: `${backBase}?mp_status=pending&booking_id=${encodeURIComponent(bookingId)}#turnos`,
          failure: `${backBase}?mp_status=failure&booking_id=${encodeURIComponent(bookingId)}#turnos`
        },
        ...(isLocal ? {} : { auto_return: 'approved' }),
        statement_descriptor: 'MD DEPILACION'
      };

      const mpRes = await mpRequest('POST', '/checkout/preferences', preference);
      if (mpRes.status < 200 || mpRes.status >= 300) {
        return sendJson(res, mpRes.status, {
          error: mpRes.data.message || 'Error al crear preferencia en Mercado Pago',
          details: mpRes.data
        });
      }

      const isTest = MP_ACCESS_TOKEN.startsWith('TEST-');
      return sendJson(res, 200, {
        id: mpRes.data.id,
        checkoutUrl: isTest ? (mpRes.data.sandbox_init_point || mpRes.data.init_point) : mpRes.data.init_point,
        init_point: mpRes.data.init_point,
        sandbox_init_point: mpRes.data.sandbox_init_point,
        mode: isTest ? 'sandbox' : 'production'
      });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  // Webhook IPN / Webhooks de Mercado Pago (para producción)
  if (req.method === 'POST' && pathname === '/api/webhook') {
    try {
      const body = await readBody(req);
      console.log('[MP Webhook recibido]', JSON.stringify(body));
      return sendJson(res, 200, { received: true });
    } catch {
      return sendJson(res, 200, { received: true });
    }
  }

  // Servir archivos estáticos
  let filePath = path.join(__dirname, pathname === '/' ? 'index.html' : pathname);
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    return res.end('Not found');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`\nMD Depilación Integral escuchando en ${PUBLIC_BASE_URL}`);
  console.log(`- Web pública: ${PUBLIC_BASE_URL}/index.html`);
  console.log(`- Panel Admin: ${PUBLIC_BASE_URL}/admin.html (usuario/pass: mddepilacion)`);
  console.log(
    MP_ACCESS_TOKEN
      ? `- Mercado Pago: CONECTADO (${MP_ACCESS_TOKEN.startsWith('TEST-') ? 'MODO PRUEBA / SANDBOX' : 'PRODUCCIÓN'})`
      : '- Mercado Pago: Sin token aún (copiá .env.example a .env y pegá tu MP_ACCESS_TOKEN)'
  );
  console.log('');
});
