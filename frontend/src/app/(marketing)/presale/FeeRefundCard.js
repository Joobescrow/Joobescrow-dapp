'use client';

// Bloc « remboursement des frais » de la presale (03/12/2026, retours experts) : la seule utilite du JOOB deja en ligne.
// 07/12/2026 : boutons par palier seulement (montant d'achat au prix courant) ; calculateur, texte et conditions retires (demande utilisateur).
// Aucun prix futur ni rendement : seulement les frais d'escrow rendus, en USDT, selon la grille config/joobDiscounts.js.
import { ethers } from 'ethers';
import styles from './presale.module.css';
import { JOOB_DISCOUNT_TIERS } from '../../../config/joobDiscounts';
import { funnel, FUNNEL } from '../../../lib/funnel';

const fmt = (n, max = 0) => n.toLocaleString('en-US', { maximumFractionDigits: max });

export default function FeeRefundCard({ currentPrice, pd, canBuy, onPick }) {
  const price = currentPrice ? Number(ethers.formatUnits(currentPrice, pd)) : 0;

  return (
    <div className={styles.statusCard}>
      <div className={styles.sideCardTitle}>Hold JOOB, get your escrow fees back</div>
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
    </div>
  );
}
