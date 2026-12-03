'use client';

// Bloc « remboursement des frais » de la presale (03/12/2026, retours experts) : la seule utilite du JOOB deja en ligne.
// Boutons par palier (montant d'achat au prix courant) + calculateur : volume mensuel -> frais rendus par an.
// Aucun prix futur ni rendement : seulement les frais d'escrow rendus, en USDT, selon la grille config/joobDiscounts.js.
import { useRef, useState } from 'react';
import Link from 'next/link';
import { ethers } from 'ethers';
import styles from './presale.module.css';
import { JOOB_DISCOUNT_TIERS } from '../../../config/joobDiscounts';
import { FEE_TIERS } from '../../../config/feeTiers';
import { funnel, FUNNEL } from '../../../lib/funnel';

const DEFAULT_MONTHLY_USD = 2000;
// Liste deroulante sombre : sans ca, Windows affiche les options en blanc sur blanc.
const OPTION_STYLE = { background: '#0b1218', color: '#fff' };
const fmt = (n, max = 0) => n.toLocaleString('en-US', { maximumFractionDigits: max });
const feeLabel = (t) => (t.maxUsdExclusive == null
  ? `$${fmt(t.minUsd)} and more (${t.bps / 100}% fee)`
  : t.minUsd <= 1 ? `Under $${fmt(t.maxUsdExclusive)} (${t.bps / 100}% fee)` : `$${fmt(t.minUsd)} to $${fmt(t.maxUsdExclusive - 0.01, 2)} (${t.bps / 100}% fee)`);

export default function FeeRefundCard({ currentPrice, pd, canBuy, onPick }) {
  const [monthly, setMonthly] = useState(String(DEFAULT_MONTHLY_USD));
  const [feeTierIdx, setFeeTierIdx] = useState(0);
  const calcTracked = useRef(false);

  const price = currentPrice ? Number(ethers.formatUnits(currentPrice, pd)) : 0;
  const vol = Math.max(0, Number(monthly) || 0);
  const feeRate = FEE_TIERS[feeTierIdx].bps / 10000;
  const markCalc = () => {
    if (!calcTracked.current) { calcTracked.current = true; funnel(FUNNEL.PRESALE_CALC); }
  };

  return (
    <div className={styles.statusCard}>
      <div className={styles.sideCardTitle}>Hold JOOB, get your escrow fees back</div>
      <p style={{ color: '#94a3b8', fontSize: '0.85rem', lineHeight: 1.5, margin: 0 }}>
        Live now. If you get paid through JoobEscrow, holding JOOB gives you part or all of your escrow fees back. Your presale allocation counts.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {JOOB_DISCOUNT_TIERS.map((t) => {
          const cost = price > 0 ? Math.ceil(t.minJoob * price * 100) / 100 : null;
          return (
            <button
              key={t.minJoob}
              type="button"
              disabled={!canBuy || cost == null}
              onClick={() => { funnel(FUNNEL.PRESALE_TIER_PICK, { tier: String(t.minJoob) }); onPick(cost.toFixed(2)); }}
              style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10,
                padding: '10px 14px', borderRadius: 12, cursor: canBuy ? 'pointer' : 'default',
                background: 'rgba(163, 230, 53, 0.06)', border: '1px solid rgba(163, 230, 53, 0.35)', color: '#fff', textAlign: 'left',
              }}
            >
              <span>
                <strong>{fmt(t.minJoob)} JOOB</strong>
                <span style={{ display: 'block', color: '#a3e635', fontSize: '0.8rem', fontWeight: 700 }}>{t.pct}% of your fees back</span>
              </span>
              {cost != null && <span style={{ fontSize: '0.8rem', color: '#cbd5e1', whiteSpace: 'nowrap' }}>Buy {fmt(cost, 2)} USDT</span>}
            </button>
          );
        })}
      </div>

      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ color: '#fff', fontWeight: 700, fontSize: '0.92rem' }}>How much would you get back?</div>
        <label style={{ color: '#94a3b8', fontSize: '0.8rem' }}>
          Your deals per month, in USD
          <input
            type="number" min="0" step="100" value={monthly}
            onChange={(e) => { setMonthly(e.target.value); markCalc(); }}
            className={styles.inputField}
            style={{ display: 'block', width: '100%', marginTop: 4, padding: '8px 10px', textAlign: 'left', fontSize: '0.95rem' }}
          />
        </label>
        <label style={{ color: '#94a3b8', fontSize: '0.8rem' }}>
          Typical deal size
          <select
            value={feeTierIdx}
            onChange={(e) => { setFeeTierIdx(Number(e.target.value)); markCalc(); }}
            className={styles.inputField}
            style={{ display: 'block', width: '100%', marginTop: 4, padding: '8px 10px', textAlign: 'left', fontSize: '0.95rem', colorScheme: 'dark', background: '#0b1218', color: '#fff' }}
          >
            {FEE_TIERS.map((t, i) => <option key={t.bps} value={i} style={OPTION_STYLE}>{feeLabel(t)}</option>)}
          </select>
        </label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {JOOB_DISCOUNT_TIERS.map((t) => {
            const perYear = vol * 12 * feeRate * (t.pct / 100);
            const cost = price > 0 ? t.minJoob * price : 0;
            const coveredAfter = feeRate > 0 ? cost / (feeRate * (t.pct / 100)) : 0;
            return (
              <div key={t.minJoob} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: '0.82rem', color: '#cbd5e1' }}>
                <span>{fmt(t.minJoob)} JOOB</span>
                <span style={{ textAlign: 'right' }}>
                  <strong style={{ color: '#a3e635' }}>{fmt(perYear, 2)} USDT back per year</strong>
                  {cost > 0 && <span style={{ display: 'block', color: '#94a3b8', fontSize: '0.75rem' }}>covers the purchase after ${fmt(coveredAfter)} of deals</span>}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <p style={{ color: '#64748b', fontSize: '0.75rem', lineHeight: 1.5, margin: 0 }}>
        Fees back are paid in the deal&apos;s token (USDT or USDC on BNB Chain) from the JoobEscrow Safe, for as long as you hold the tier.
        Purchase amounts use the current presale price. <Link href="/security#joob-discounts" style={{ color: '#a3e635' }}>Conditions →</Link>
      </p>
    </div>
  );
}
