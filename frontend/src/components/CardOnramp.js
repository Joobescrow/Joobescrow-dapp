'use client';

// « No crypto? Buy BNB with card » : thirdweb Bridge prepare un lien Transak qui livre des
// BNB sur BNB Chain au wallet connecte. Ensuite l'utilisateur paie avec BNB dans la carte
// d'achat (LI.FI echange et appelle buyFor en une transaction, gas compris).
import { useState } from 'react';
import {
  CARD_ONRAMP_ENABLED, THIRDWEB_CLIENT_ID, CARD_ONRAMP_PROVIDER, CARD_ONRAMP_MIN_USD, CARD_ONRAMP_DEFAULT_USD,
} from '../config/cardOnramp';

const BNB = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE';

export async function prepareCardOnramp({ receiver, usd, bnbPriceUsd }) {
  const wei = BigInt(Math.floor((usd / bnbPriceUsd) * 1e9)) * 10n ** 9n;
  const res = await fetch('https://bridge.thirdweb.com/v1/onramp/prepare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-client-id': THIRDWEB_CLIENT_ID },
    body: JSON.stringify({ onramp: CARD_ONRAMP_PROVIDER, chainId: 56, tokenAddress: BNB, receiver, amount: wei.toString() }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.data?.link) throw new Error(json?.message || 'ONRAMP_FAILED');
  return json.data;
}

export default function CardOnramp({ account, bnbRow, onPayWithBnb, className, inputRowClass, inputClass, hint, doneText }) {
  const [usd, setUsd] = useState(String(CARD_ONRAMP_DEFAULT_USD));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [opened, setOpened] = useState(false);
  if (!CARD_ONRAMP_ENABLED || !account || !bnbRow?.priceUSD) return null;

  const value = Number(usd);
  const tooLow = !(value >= CARD_ONRAMP_MIN_USD);

  const go = async () => {
    if (tooLow || busy) return;
    setBusy(true); setError(null);
    // Fenetre ouverte au clic (sinon bloquee comme pop-up), redirigee une fois le lien pret.
    const win = window.open('about:blank', '_blank');
    try {
      const data = await prepareCardOnramp({ receiver: account, usd: value, bnbPriceUsd: bnbRow.priceUSD });
      if (win) win.location.href = data.link; else window.location.href = data.link;
      setOpened(true);
      onPayWithBnb?.(bnbRow);
    } catch {
      win?.close();
      setError('Card payment is not available right now. Please try again later.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className={className}>
      <summary>No crypto? Buy BNB with a card</summary>
      <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '8px 0' }}>
        {hint ?? <>BNB is sent straight to your connected wallet ({account.slice(0, 6)}…{account.slice(-4)}).
        Then pay with BNB here: one signature, gas included. Minimum ${CARD_ONRAMP_MIN_USD}. Card fees are lower on larger amounts.</>}
      </p>
      <div className={inputRowClass} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          type="number" inputMode="decimal" min={CARD_ONRAMP_MIN_USD} step="any"
          value={usd} onChange={(e) => { setUsd(e.target.value); setError(null); }}
          aria-label="Amount to buy in USD" className={inputClass} style={{ flex: 1, minWidth: 0 }}
        />
        <button type="button" onClick={go} disabled={tooLow || busy} className="btn btn-outline" style={{ padding: '6px 12px', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
          {busy ? 'Opening…' : `Buy $${Number.isFinite(value) ? value : 0} of BNB`}
        </button>
      </div>
      {tooLow && usd !== '' && <div style={{ color: '#f87171', fontSize: '0.76rem', marginTop: 4 }}>Minimum ${CARD_ONRAMP_MIN_USD}.</div>}
      {error && <div style={{ color: '#f87171', fontSize: '0.76rem', marginTop: 4 }}>{error}</div>}
      {opened && (
        <div style={{ color: '#A3E635', fontSize: '0.78rem', marginTop: 6 }}>
          {doneText ?? 'Payment page opened. Once your BNB arrives, BNB is already selected above: enter your amount and buy.'}
        </div>
      )}
      <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: 6 }}>Card payment by Transak, via thirdweb. Identity check may be required.</div>
    </details>
  );
}
