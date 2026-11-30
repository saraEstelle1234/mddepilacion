/**
 * Vercel Serverless Function — GET /api/mp-config
 */
export default function handler(req, res) {
  const token = (process.env.MP_ACCESS_TOKEN || '').trim();
  const isTest = token.startsWith('TEST-');
  return res.status(200).json({
    configured: Boolean(token),
    mode: !token ? 'unconfigured' : isTest ? 'sandbox' : 'production'
  });
}
