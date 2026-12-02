'use client';

// Achat d'USDT par carte : thirdweb Bridge prepare un lien Transak qui livre des USDT BEP20
// au wallet connecte (presale et escrow).
import { THIRDWEB_CLIENT_ID, CARD_ONRAMP_PROVIDER } from '../config/cardOnramp';


// Transak refuse le lien (Access Denied, T-INF-110) quand le navigateur envoie joobescrow.com
// comme provenance. La fenetre ouverte au clic (pas de blocage pop-up) recoit une page minimale
// sans referrer qui redirige vers Transak.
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

// Transak (via thirdweb) livre des USDT BEP20 directement au wallet : demander des BNB ajoutait
// un echange USDT -> BNB a signer par l'utilisateur, avec du gas qu'il n'a pas. On demande donc l'USDT.
const USDT_BSC = '0x55d398326f99059fF775485246999027B3197955';
export async function prepareCardOnramp({ receiver, usd }) {
  const wei = BigInt(Math.floor(usd * 100)) * 10n ** 16n;
  const res = await fetch('https://bridge.thirdweb.com/v1/onramp/prepare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-client-id': THIRDWEB_CLIENT_ID },
    body: JSON.stringify({ onramp: CARD_ONRAMP_PROVIDER, chainId: 56, tokenAddress: USDT_BSC, receiver, amount: wei.toString() }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.data?.link) throw new Error(json?.message || 'ONRAMP_FAILED');
  return json.data;
}
