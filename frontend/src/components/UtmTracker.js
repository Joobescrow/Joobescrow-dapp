'use client';

// Compteur des visites par canal (Worker stats.joobescrow.com, route /utm), voir lib/channel.js.
// Une visite par onglet et par canal ; rien pour une navigation interne ou une visite directe.
import { useEffect } from 'react';
import { landingChannel, currentChannel, postStats } from '../lib/channel';

export default function UtmTracker() {
  useEffect(() => {
    try {
      const ch = landingChannel();
      if (!ch) return;
      currentChannel(); // garde ce canal 30 jours pour les etapes du parcours
      const seenKey = `utm_seen:${ch.src}|${ch.camp}`;
      if (sessionStorage.getItem(seenKey)) return;
      sessionStorage.setItem(seenKey, '1');
      postStats('/utm', { src: ch.src, camp: ch.camp, page: window.location.pathname });
    } catch { /* le comptage ne doit jamais bloquer la page */ }
  }, []);
  return null;
}
