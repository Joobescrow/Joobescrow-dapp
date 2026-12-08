'use client';

// Compteur des visites par canal (Worker stats.joobescrow.com, route /utm).
// Envoie une visite par onglet et par canal : utm_source / utm_campaign du lien, sinon le site
// d'origine (t.co, t.me...) quand le visiteur vient d'un autre site. Rien n'est envoye pour une
// navigation interne ou une visite directe. Aucune adresse, aucun wallet, aucun identifiant.
import { useEffect } from 'react';

const ENDPOINT = 'https://stats.joobescrow.com/utm';
const OWN_HOSTS = ['joobescrow.com', 'www.joobescrow.com'];

export default function UtmTracker() {
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      let src = (q.get('utm_source') || '').trim().toLowerCase();
      let camp = (q.get('utm_campaign') || '').trim().toLowerCase();
      if (!src && document.referrer) {
        const host = new URL(document.referrer).hostname.toLowerCase().replace(/^www\./, '');
        if (host && !OWN_HOSTS.includes(host) && !OWN_HOSTS.includes(`www.${host}`)) { src = `ref-${host}`; camp = '';  }
      }
      if (!src) return;
      const seenKey = `utm_seen:${src}|${camp}`;
      if (sessionStorage.getItem(seenKey)) return;
      sessionStorage.setItem(seenKey, '1');
      const body = JSON.stringify({ src, camp, page: window.location.pathname });
      const blob = new Blob([body], { type: 'text/plain' });
      if (!(navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, blob))) {
        fetch(ENDPOINT, { method: 'POST', body, headers: { 'content-type': 'text/plain' }, keepalive: true, mode: 'cors' }).catch(() => {});
      }
    } catch { /* le comptage ne doit jamais bloquer la page */ }
  }, []);
  return null;
}
