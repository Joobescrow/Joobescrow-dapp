// Canal d'arrivee du visiteur, pour le compteur prive (Worker stats.joobescrow.com, src/utm.js).
// Canal = utm_source / utm_campaign du lien, sinon le site d'origine ("ref-t.co", "ref-t.me"...).
// Le dernier canal connu est garde 30 jours dans le navigateur (localStorage), pour rattacher
// un achat fait plus tard au post qui a amene le visiteur. Aucune adresse ni wallet.

export const STATS_ENDPOINT = 'https://stats.joobescrow.com';
const OWN_HOSTS = ['joobescrow.com', 'www.joobescrow.com'];
const STORE_KEY = 'joob_channel';
const KEEP_MS = 30 * 86_400_000;

/** Canal de la page actuelle (lien UTM ou site d'origine externe), ou null. */
export function landingChannel() {
  try {
    const q = new URLSearchParams(window.location.search);
    const src = (q.get('utm_source') || '').trim().toLowerCase();
    if (src) return { src, camp: (q.get('utm_campaign') || '').trim().toLowerCase() };
    if (document.referrer) {
      const host = new URL(document.referrer).hostname.toLowerCase().replace(/^www\./, '');
      if (host && !OWN_HOSTS.includes(host)) return { src: `ref-${host}`, camp: '' };
    }
  } catch { /* URL ou referrer illisible */ }
  return null;
}

/** Canal a rattacher aux etapes : celui de la page, sinon le dernier garde (30 j), sinon "direct". */
export function currentChannel() {
  try {
    const now = landingChannel();
    if (now) {
      localStorage.setItem(STORE_KEY, JSON.stringify({ ...now, t: Date.now() }));
      return now;
    }
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved && Date.now() - saved.t < KEEP_MS) return { src: saved.src, camp: saved.camp };
  } catch { /* stockage indisponible */ }
  return { src: 'direct', camp: '' };
}

export function postStats(path, payload) {
  try {
    const body = JSON.stringify(payload);
    const blob = new Blob([body], { type: 'text/plain' });
    if (navigator.sendBeacon && navigator.sendBeacon(`${STATS_ENDPOINT}${path}`, blob)) return;
    fetch(`${STATS_ENDPOINT}${path}`, { method: 'POST', body, headers: { 'content-type': 'text/plain' }, keepalive: true, mode: 'cors' }).catch(() => {});
  } catch { /* le comptage ne doit jamais bloquer la page */ }
}

/** Etape du parcours, une fois par onglet et par etape. */
export function sendStep(step) {
  try {
    const seen = `step_seen:${step}`;
    if (sessionStorage.getItem(seen)) return;
    sessionStorage.setItem(seen, '1');
    const { src, camp } = currentChannel();
    postStats('/utm/step', { step, src, camp });
  } catch { /* idem */ }
}
