'use client';

// Achat par carte via thirdweb Bridge, livre au wallet connecte (presale et escrow) :
// ETH natif sur Base par Transak (livre directement, meme cout que l'USDT BEP20, ~9,7 % a 50 $).
// Sur BNB Chain, Transak ne livre que de l'USDT : sans BNB, l'acheteur ne pouvait pas payer le gas.
// Avec l'ETH sur Base, une seule signature : la carte d'achat presale (LI.FI -> buyFor) ou le bridge
// (USDT + un peu de BNB pour le gas) paient le gas en ETH sur Base. Pas de Coinbase (compte obligatoire).
import { THIRDWEB_CLIENT_ID, CARD_ONRAMP_PROVIDER } from '../config/cardOnramp';

export const CARD_CHAIN_ID = 8453; // Base
const NATIVE_ETH = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE';

// Transak refuse le lien (Access Denied, T-INF-110) quand le navigateur envoie joobescrow.com
// comme provenance. La fenetre ouverte au clic (pas de blocage pop-up) recoit une page minimale
// sans referrer qui redirige vers le fournisseur.
export function openOnrampLink(win, link) {
  const safe = link.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const html = `<!doctype html><meta name="referrer" content="no-referrer"><meta http-equiv="refresh" content="0;url=${safe}"><title>Opening card payment…</title>`;
  if (win) {
    try { win.opener = null; } catch { /* ignore */ }
    win.document.open(); win.document.write(html); win.document.close();
    return;
  }
  const a = document.createElement('a');
  a.href = link; a.target = '_blank'; a.rel = 'noopener noreferrer';
  document.body.appendChild(a); a.click(); a.remove();
}

async function prepare(body) {
  const res = await fetch('https://bridge.thirdweb.com/v1/onramp/prepare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-client-id': THIRDWEB_CLIENT_ID },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.data?.link) throw new Error(json?.message || 'ONRAMP_FAILED');
  return json.data;
}

// Pays du visiteur (route /api/geo) : sans lui, thirdweb prepare un lien pour les Etats-Unis en USD.
async function visitorCountry() {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch('/api/geo', { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(t);
    const { country } = await res.json();
    return typeof country === 'string' && /^[A-Z]{2}$/.test(country) ? country : null;
  } catch {
    return null;
  }
}

// ETH sur Base pour `usd` dollars (cours fourni par le catalogue LI.FI), lien adapte au pays du visiteur.
export async function prepareCardOnramp({ receiver, usd, ethPriceUsd }) {
  const wei = BigInt(Math.floor((usd / ethPriceUsd) * 1e9)) * 10n ** 9n;
  const body = { onramp: CARD_ONRAMP_PROVIDER, chainId: CARD_CHAIN_ID, tokenAddress: NATIVE_ETH, receiver, amount: wei.toString() };
  const country = await visitorCountry();
  if (!country) return prepare(body);
  try {
    return await prepare({ ...body, country });
  } catch {
    return prepare(body); // pays refuse par le fournisseur : lien par defaut, Transak redemande le pays
  }
}

// Ligne du catalogue LI.FI pour l'ETH natif sur Base.
export const isCardRow = (r) => r.chainId === CARD_CHAIN_ID && /^0x0{40}$/i.test(r.address);
