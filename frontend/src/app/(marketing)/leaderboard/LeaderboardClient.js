'use client';

import { TOP_BUYERS } from '../../../config/leaderboard';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import styles from '../airdrop/airdrop.module.css';

const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const usd = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (s) => new Date(s * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const hm = (s) => new Date(s * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
const scan = (a) => `https://bscscan.com/address/${a}`;

function Table({ rows, cols }) {
  if (!rows.length) return <p className={styles.muted}>No entry yet. The top spot is open.</p>;
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead><tr><th>#</th><th>Wallet</th>{cols.map((c) => <th key={c.h}>{c.h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.address}>
              <td>{i + 1}</td>
              <td className={styles.mono}><a href={scan(r.address)} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit' }}>{short(r.address)}</a></td>
              {cols.map((c) => <td key={c.h} className={c.cls ? styles[c.cls] : undefined}>{c.v(r, i)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Classements calcules par /api/leaderboard (on-chain, cache 10 minutes, config/leaderboard.js).
// 11/12/2026 : All time par defaut, parrains depuis le debut (sans prix), Top Buyers (programme termine le 07/12)
// archive dans un bloc replie, compteur du Final Sprint Bonus (liste detaillee sur /airdrop).
export default function LeaderboardClient() {
  const [d, setD] = useState(null);
  const [tab, setTab] = useState('all');
  // #referrers ou #all ouvre l'onglet correspondant (liens depuis /presale).
  useEffect(() => {
    const t = setTimeout(() => {
      const h = window.location.hash.slice(1);
      if (h === 'referrers') setTab('ref');
      else if (h === 'all') setTab('all');
    }, 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    let alive = true;
    fetch('/api/leaderboard')
      .then((r) => r.json())
      .then((x) => { if (alive) setD(x); })
      .catch(() => { if (alive) setD({ error: 'unavailable' }); });
    return () => { alive = false; };
  }, []);

  if (!d) return <div className={`glass-panel ${styles.card}`}><p className={styles.muted} style={{ margin: 0 }}>Reading the blockchain…</p></div>;
  if (d.error) return <div className={`glass-panel ${styles.card}`}><p className={styles.muted} style={{ margin: 0 }}>The leaderboard is temporarily unavailable. Please try again in a few minutes.</p></div>;

  const { week, referrers: ref, allTime, totals, finalSprint: fs } = d;
  const tabs = [
    { id: 'all', label: 'Top buyers · all time' },
    { id: 'ref', label: 'Top referrers · all time' },
  ];

  return (
    <div className={styles.wrap}>
      {fs && fs.started && !fs.ended && (
        <div className={styles.booster} role="note">
          <strong>Final Sprint Bonus:</strong> {Math.floor(fs.allocated).toLocaleString('en-US')} / {fs.cap.toLocaleString('en-US')} bonus JOOB allocated
          {' '}({fs.wallets} {fs.wallets === 1 ? 'wallet' : 'wallets'}), first come, first served.{' '}
          <Link href="/airdrop#final-sprint">See the list</Link>{' · '}
          <Link href="/presale?utm_source=site&utm_campaign=leaderboard">Go to the presale</Link>
        </div>
      )}

      <div className={`glass-panel ${styles.card}`}>
        <div className={styles.tabs} role="tablist">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`${styles.tab} ${tab === t.id ? styles.tabActive : ''}`}>{t.label}</button>
          ))}
        </div>

        {tab === 'all' && (
          <>
            <div className={styles.stats}>
              <div><span>Raised</span><b>{usd(totals.raised)} USDT</b></div>
              <div><span>Buyers</span><b>{totals.buyers}</b></div>
              <div><span>Purchases</span><b>{totals.purchases}</b></div>
            </div>
            <div style={{ marginTop: 14 }}>
              <Table rows={allTime} cols={[
                { h: 'Bought', cls: 'amount', v: (r) => `${usd(r.usd)} USDT` },
                { h: 'Purchases', v: (r) => r.purchases },
              ]} />
            </div>
          </>
        )}

        {tab === 'ref' && (
          <>
            <p className={styles.sub}>Ranked by presale volume brought through each referral link since the start of the presale. Your link earns 2% in JOOB on every purchase it brings.</p>
            <div style={{ marginTop: 14 }}>
              <Table rows={ref.rows} cols={[
                { h: 'Volume brought', cls: 'amount', v: (r) => `${usd(r.usd)} USDT` },
                { h: 'Buyers', v: (r) => r.buyers },
              ]} />
            </div>
            <p className={styles.sub} style={{ marginTop: 14, marginBottom: 0 }}>
              Get your link on the <Link href="/presale" className="text-gradient font-bold">presale page, Referral tab</Link>.
            </p>
          </>
        )}
      </div>

      {/* Archive : programme Top Buyers termine le 07/12/2026, paiements publies (preuve). */}
      {week && week.ended && (
        <details className={`glass-panel ${styles.card}`}>
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Past program: weekly Top Buyers (ended {day(week.end)})</summary>
          <p className={styles.sub} style={{ marginTop: 14 }}>
            The weekly Top Buyers program ended on {day(week.end)} at {hm(week.end)} UTC. Final week results below, paid in USDT as announced, every transaction published.
          </p>
          <div className={styles.stats}>
            <div><span>Prize pool</span><b>{usd(week.pool)} USDT</b></div>
            <div><span>Bought in the final week</span><b>{usd(week.volume)} USDT</b></div>
            <div><span>Ended {day(week.end)} · {hm(week.end)} UTC</span><b>ended</b></div>
          </div>
          <div style={{ marginTop: 14 }}>
            <Table rows={week.rows} cols={[
              { h: 'Bought', v: (r) => `${usd(r.usd)} USDT` },
              { h: 'Prize', cls: 'amount', v: (r, i) => {
                if (i >= week.topN) return '';
                const tx = TOP_BUYERS.finalPayouts ? TOP_BUYERS.finalPayouts[r.address.toLowerCase()] : null;
                return tx
                  ? <a href={`https://bscscan.com/tx/${tx}`} target="_blank" rel="noopener noreferrer" style={{ color: '#a3e635' }}>{usd(r.prize)} USDT paid ↗</a>
                  : `${usd(r.prize)} USDT`;
              } },
            ]} />
          </div>
        </details>
      )}
    </div>
  );
}
