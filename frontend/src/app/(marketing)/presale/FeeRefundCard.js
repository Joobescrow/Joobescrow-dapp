'use client';

// Bloc « remboursement des frais » de la presale (03/12/2026, retours experts) : la seule utilite du JOOB deja en ligne.
// Boutons par palier (montant d'achat au prix courant) + calculateur : montant d'un deal x deals par mois -> frais payes -> frais rendus par an.
// Aucun prix futur ni rendement : seulement les frais d'escrow rendus, en USDT, selon la grille config/joobDiscounts.js.
import { useRef, useState } from 'react';
import Link from 'next/link';
import { ethers } from 'ethers';
import styles from './presale.module.css';
import { JOOB_DISCOUNT_TIERS } from '../../../config/joobDiscounts';
import { FEE_TIERS, FEE_MAX_USD } from '../../../config/feeTiers';
import { funnel, FUNNEL } from '../../../lib/funnel';

// Calculateur en 2 questions simples (03/12, « je ne comprends pas » sur la version volume + tranche) :
// montant d'un deal habituel (la tranche de frais en decoule) et nombre de deals par mois.
const DEFAULT_DEAL_USD = 500;
const DEFAULT_DEALS_PER_MONTH = 4;
const fmt = (n, max = 0) => n.toLocaleString('en-US', { maximumFractionDigits: max });
const feeTierFor = (usd) => (usd > FEE_MAX_USD ? null : FEE_TIERS.find((t) => usd >= t.minUsd && (t.maxUsdExclusive == null || usd < t.maxUsdExclusive)) || null);
const INPUT_STYLE = {
  display: 'block', width: '100%', marginTop: 4, padding: '8px 10px', textAlign: 'left', fontSize: '0.95rem',
  border: '1px solid rgba(255,255,255,0.18)', borderRadius: 8, background: 'rgba(0,0,0,0.25)', color: '#fff',
};

export default function FeeRefundCard({ currentPrice, pd, canBuy, onPick }) {
  const [dealUsd, setDealUsd] = useState(String(DEFAULT_DEAL_USD));
  const [dealsPerMonth, setDealsPerMonth] = useState(String(DEFAULT_DEALS_PER_MONTH));
  const calcTracked = useRef(false);

  const price = currentPrice ? Number(ethers.formatUnits(currentPrice, pd)) : 0;
  const deal = Math.max(0, Number(dealUsd) || 0);
  const count = Math.max(0, Number(dealsPerMonth) || 0);
  const feeTier = feeTierFor(deal);
  const feeRate = feeTier ? feeTier.bps / 10000 : 0;
  const feePerDeal = deal * feeRate;
  const monthlyFees = feePerDeal * count;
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
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <label style={{ color: '#94a3b8', fontSize: '0.8rem' }}>
            1. Amount of one deal (USD)
            <input
              type="number" min="1" max="100000" step="50" value={dealUsd}
              onChange={(e) => { setDealUsd(e.target.value); markCalc(); }}
              style={INPUT_STYLE}
            />
          </label>
          <label style={{ color: '#94a3b8', fontSize: '0.8rem' }}>
            2. Deals per month
            <input
              type="number" min="0" step="1" value={dealsPerMonth}
              onChange={(e) => { setDealsPerMonth(e.target.value); markCalc(); }}
              style={INPUT_STYLE}
            />
          </label>
        </div>
        <div style={{ fontSize: '0.84rem', color: '#cbd5e1' }}>
          {feeTier && deal >= 1
            ? <>Your fees: <strong style={{ color: '#fff' }}>{fmt(monthlyFees, 2)} USDT per month</strong> ({feeTier.bps / 100}% per deal)</>
            : 'Enter a deal amount between $1 and $100,000.'}
        </div>
        {/* Tableau simple : achat | frais rendus par an | breakeven en mois (03/12, demande utilisateur). */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', fontSize: '0.82rem', borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.08)' }}>
          {['You buy', 'Back per year', 'Breakeven'].map((h, i) => (
            <div key={h} style={{ padding: '6px 10px', color: '#94a3b8', fontSize: '0.75rem', background: 'rgba(255,255,255,0.04)', textAlign: i ? 'right' : 'left' }}>{h}</div>
          ))}
          {JOOB_DISCOUNT_TIERS.map((t) => {
            const perMonthBack = monthlyFees * (t.pct / 100);
            const cost = price > 0 ? Math.ceil(t.minJoob * price * 100) / 100 : 0;
            const months = perMonthBack > 0 && cost > 0 ? Math.ceil(cost / perMonthBack) : null;
            const cell = { padding: '8px 10px', borderTop: '1px solid rgba(255,255,255,0.06)' };
            return [
              <div key={`a${t.minJoob}`} style={cell}>
                <strong style={{ color: '#fff' }}>{cost > 0 ? `${fmt(cost, 2)} USDT` : `${fmt(t.minJoob)} JOOB`}</strong>
                <span style={{ display: 'block', color: '#94a3b8', fontSize: '0.72rem' }}>{fmt(t.minJoob)} JOOB, {t.pct}% back</span>
              </div>,
              <div key={`b${t.minJoob}`} style={{ ...cell, textAlign: 'right', color: '#a3e635', fontWeight: 700 }}>{fmt(perMonthBack * 12, 2)} USDT</div>,
              <div key={`c${t.minJoob}`} style={{ ...cell, textAlign: 'right', color: '#fff', fontWeight: 700 }}>{months == null ? '-' : `${fmt(months)} month${months > 1 ? 's' : ''}`}</div>,
            ];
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
