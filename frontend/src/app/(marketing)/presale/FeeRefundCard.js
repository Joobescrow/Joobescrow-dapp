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
      <div className={styles.feeTiers}>
        {JOOB_DISCOUNT_TIERS.map((t) => {
          const cost = price > 0 ? Math.ceil(t.minJoob * price * 100) / 100 : null;
          return (
            <button
              key={t.minJoob}
              type="button"
              className={styles.feeTier}
              disabled={!canBuy || cost == null}
              onClick={() => { funnel(FUNNEL.PRESALE_TIER_PICK, { tier: String(t.minJoob) }); onPick(cost.toFixed(2)); }}
            >
              <span className={styles.feeTierLabel}>{fmt(t.minJoob)} JOOB <span>{t.pct}% back</span></span>
              {cost != null && <span className={styles.feeTierVal}>{fmt(cost, 2)} USDT</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
