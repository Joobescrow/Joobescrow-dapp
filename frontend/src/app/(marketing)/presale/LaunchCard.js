// Bloc « Launch & liquidity » de la presale (03/12/2026, retour expert) : regroupe ce qui est deja publie
// (fin de vente et vesting lus dans le contrat, part de la levee pour le pool et regle de prix depuis la config).
import Link from 'next/link';
import styles from './presale.module.css';
import { POOL_PCT_OF_RAISE } from '../../../config/tokenomics';
import { LISTING_RULE_TEXT } from '../../../config/presale';

const fmtDay = (s) => new Date(Number(s) * 1000).toLocaleString('en-GB', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' UTC';

export default function LaunchCard({ endTime, tgeBps, vestingDuration }) {
  const tgePct = Number(tgeBps) / 100;
  const vestDays = Math.round(Number(vestingDuration) / 86400);
  const rows = [
    ['Sale ends', `${fmtDay(endTime)}. Anyone can then finalize the sale on-chain and claims open.`],
    ['Your tokens', `${tgePct}% claimable at the end of the sale, the rest unlocks every second over ${vestDays} days.`],
    ['Liquidity', `${POOL_PCT_OF_RAISE}% of the funds raised go to a JOOB/USDT pool on PancakeSwap, LP tokens locked 12 months or more.`],
    ['Planned pool price', `${LISTING_RULE_TEXT}. The market sets the price after that.`],
    ['Unsold tokens', 'Burned in a public on-chain transaction.'],
  ];
  return (
    <div className={styles.statusCard}>
      <div className={styles.sideCardTitle}>Launch &amp; liquidity</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {rows.map(([k, v]) => (
          <div key={k} style={{ fontSize: '0.84rem', lineHeight: 1.5 }}>
            <span style={{ color: '#a3e635', fontWeight: 700 }}>{k}: </span>
            <span style={{ color: '#cbd5e1' }}>{v}</span>
          </div>
        ))}
      </div>
      <p style={{ color: '#64748b', fontSize: '0.75rem', margin: 0 }}>
        <Link href="/tokenomics#use-of-funds" style={{ color: '#a3e635' }}>Use of funds →</Link>
        {' · '}
        <Link href="/presale-terms" style={{ color: '#a3e635' }}>Presale terms →</Link>
      </p>
    </div>
  );
}
