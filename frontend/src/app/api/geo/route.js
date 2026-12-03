// Pays du visiteur (en-tete geo de Vercel), pour la carte : sans pays, thirdweb prepare le lien
// Transak pour les Etats-Unis en USD (constate le 03/12/2026) ; avec FR, lien en EUR pour la France.
export const dynamic = 'force-dynamic';

export function GET(request) {
  const raw = request.headers.get('x-vercel-ip-country') || '';
  const country = /^[A-Z]{2}$/.test(raw) ? raw : null;
  return Response.json({ country }, { headers: { 'Cache-Control': 'no-store' } });
}
