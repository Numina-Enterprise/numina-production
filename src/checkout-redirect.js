export const CHECKOUT_PATH = '/api/payments/v1/checkout';
const SELF_HOSTED_OFFERINGS = new Set([
  'diagnostic',
  'audit',
  'retainer',
  'credits-10k',
  'credits-100k',
  'credits-1m'
]);

async function readOffering(req) {
  const type = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const raw = await req.text();
  if (type === 'application/json') {
    try { return JSON.parse(raw)?.offering || ''; } catch { return ''; }
  }
  return new URLSearchParams(raw).get('offering') || '';
}

export async function checkoutRedirect(req) {
  const offering = await readOffering(req);
  const target = SELF_HOSTED_OFFERINGS.has(offering)
    ? `/checkout?offering=${encodeURIComponent(offering)}`
    : '/checkout';
  return new Response(null, {
    status: 303,
    headers: { location: target, 'cache-control': 'no-store' }
  });
}
