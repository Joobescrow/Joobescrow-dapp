'use client';

// Achat par carte via thirdweb Bridge, livre au wallet connecte (presale et escrow) :
// USDT BEP20 par Transak (Transak via thirdweb ne livre que de l'USDT). Pas de Coinbase :
// compte Coinbase obligatoire hors Etats-Unis, refuse par l'utilisateur le 02/12/2026.
import { THIRDWEB_CLIENT_ID, CARD_ONRAMP_PROVIDER } from '../config/cardOnramp';

const USDT_BSC = '0x55d398326f99059fF775485246999027B3197955';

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

// USDT sur BNB Chain, montant en USD (1 USDT ~ 1 USD).
export function prepareCardOnramp({ receiver, usd }) {
  const wei = BigInt(Math.floor(usd * 100)) * 10n ** 16n;
  return prepare({ onramp: CARD_ONRAMP_PROVIDER, chainId: 56, tokenAddress: USDT_BSC, receiver, amount: wei.toString() });
}
