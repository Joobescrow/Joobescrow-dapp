'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ethers } from 'ethers';
import { useWeb3 } from '../../../context/Web3Context';
import { STAKING, STAKING_POOLS, STAKING_ABI, ERC20_ABI } from '../../../config/staking';
import { walletErrorMessage, isUserRejection } from '../../../lib/walletErrors';

const GREEN = '#22C55E';
const LIME = '#A3E635';

const fmt = (wei, dp = 2) => {
  if (wei == null) return '-';
  const n = Number(ethers.formatUnits(wei, STAKING.decimals));
  return n.toLocaleString('en-US', { maximumFractionDigits: dp });
};
const POOLS = STAKING_POOLS.filter((p) => p.address);
const fmtDate = (sec) => (sec ? new Date(Number(sec) * 1000).toUTCString().replace(':00 GMT', ' UTC') : '-');

const card = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(163,230,53,0.18)', borderRadius: 16, padding: 20 };
const btn = (primary, disabled) => ({
  padding: '12px 18px', borderRadius: 12, fontWeight: 700, cursor: disabled ? 'not-allowed' : 'pointer',
  border: primary ? 'none' : `1px solid ${GREEN}`, color: primary ? '#0b0f0c' : GREEN,
  background: primary ? `linear-gradient(90deg, ${GREEN}, ${LIME})` : 'transparent', opacity: disabled ? 0.45 : 1,
});

export default function StakingClient() {
  const { account, provider, readProvider, connectWallet, ensureCorrectChain } = useWeb3();
  const [g, setG] = useState(null);
  const [u, setU] = useState(null);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('stake');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  const [poolId, setPoolId] = useState(POOLS[0].id);
  const pool = POOLS.find((p) => p.id === poolId) || POOLS[0];
  const addr = pool.address;

  const refresh = useCallback(async () => {
    if (!readProvider) return;
    const s = new ethers.Contract(addr, STAKING_ABI, readProvider);
    const [totalStaked, periodFinish, perPeriod, cooldown, paused] = await Promise.all([
      s.totalStaked(), s.periodFinish(), s.getRewardForDuration(), s.withdrawCooldown(), s.paused(),
    ]);
    setG({ totalStaked, periodFinish, perPeriod, cooldown, paused, now: BigInt(Math.floor(Date.now() / 1000)) });
    if (account) {
      const t = new ethers.Contract(STAKING.token, ERC20_ABI, readProvider);
      const [wallet, staked, earned, pending, readyAt, allowance] = await Promise.all([
        t.balanceOf(account), s.balanceOf(account), s.earned(account), s.pendingWithdrawal(account),
        s.withdrawReadyAt(account), t.allowance(account, addr),
      ]);
      setU({ wallet, staked, earned, pending, readyAt, allowance });
    } else setU(null);
  }, [readProvider, account, addr, poolId]); // poolId : relecture a chaque changement d'onglet

  useEffect(() => {
    const first = setTimeout(() => refresh().catch((e) => console.error('[Staking] read:', e)), 0);
    const id = setInterval(() => refresh().catch(() => {}), 30000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [refresh]);

  // Ouvert seulement quand le Safe a finance une periode de recompenses.
  const open = g && g.periodFinish > 0n && !g.paused;
  const now = g ? g.now : 0n;
  const periodLive = g && g.periodFinish > now;
  const cooldownDays = g ? Number(g.cooldown) / 86400 : 7;

  let parsed = null;
  try { parsed = amount ? ethers.parseUnits(amount, STAKING.decimals) : null; } catch { parsed = null; }
  const max = u ? (mode === 'stake' ? u.wallet : u.staked) : 0n;
  const amountOk = parsed != null && parsed > 0n && parsed <= max;

  const run = async (label, fn) => {
    setMsg(null);
    if (!provider || !account) { await connectWallet(); return; }
    try {
      if (!(await ensureCorrectChain())) return;
      setBusy(label);
      const signer = new ethers.JsonRpcSigner(provider, account);
      await fn(signer);
      setAmount('');
      await refresh();
    } catch (e) {
      if (!isUserRejection(e)) { console.error('[Staking]', e); setMsg({ err: true, text: walletErrorMessage(e) }); }
    } finally { setBusy(''); }
  };

  const doStake = () => run('Staking…', async (signer) => {
    const t = new ethers.Contract(STAKING.token, ERC20_ABI, signer);
    const s = new ethers.Contract(addr, STAKING_ABI, signer);
    if (u.allowance < parsed) { setBusy('Approving JOOB…'); await (await t.approve(addr, parsed)).wait(); setBusy('Staking…'); }
    await (await s.deposit(parsed)).wait();
    setMsg({ text: 'JOOB staked.' });
  });
  const doRequest = () => run('Requesting withdrawal…', async (signer) => {
    const s = new ethers.Contract(addr, STAKING_ABI, signer);
    await (await s.requestWithdraw(parsed)).wait();
    setMsg({ text: `Withdrawal requested. Your JOOB can be withdrawn in ${cooldownDays} days.` });
  });
  const doComplete = () => run('Withdrawing…', async (signer) => {
    const s = new ethers.Contract(addr, STAKING_ABI, signer);
    await (await s.completeWithdraw()).wait();
    setMsg({ text: 'JOOB sent back to your wallet.' });
  });
  const doClaim = () => run('Claiming rewards…', async (signer) => {
    const s = new ethers.Contract(addr, STAKING_ABI, signer);
    await (await s.claim()).wait();
    setMsg({ text: 'Rewards sent to your wallet.' });
  });

  const pendingReady = u && u.pending > 0n && now >= u.readyAt;

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <h1 style={{ fontSize: 'clamp(2rem, 5vw, 3rem)', textAlign: 'center', margin: '0 0 12px' }}>
        JOOB <span style={{ color: LIME }}>Staking</span>
      </h1>
      <p style={{ textAlign: 'center', opacity: 0.8, margin: '0 auto 28px', maxWidth: 620 }}>
        Stake JOOB, earn JOOB. Rewards are shared every 30 days between all stakers, in proportion to their stake and time staked.
        Withdrawals take {cooldownDays} days. No guaranteed yield.
      </p>

      {POOLS.length > 1 && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 20 }}>
          {POOLS.map((p) => (
            <button key={p.id} onClick={() => { setPoolId(p.id); setG(null); setU(null); setAmount(''); setMsg(null); }} style={{ ...btn(p.id === poolId, false), padding: '8px 16px' }}>
              {p.label}
            </button>
          ))}
        </div>
      )}

      {!open && (
        <div style={{ ...card, textAlign: 'center', marginBottom: 20 }}>
          <strong style={{ color: LIME }}>Staking opens after the TGE.</strong>
          <p style={{ opacity: 0.8, margin: '8px 0 0' }}>
            The contract is deployed, audited by SpyWolf and owned by our Safe multisig. It opens once the first reward period is funded.
            Claim your presale JOOB first on <Link href="/presale" style={{ color: GREEN }}>joobescrow.com/presale</Link>.
          </p>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 20 }}>
        <div style={card}><div style={{ opacity: 0.6, fontSize: 13 }}>Total staked</div><div style={{ fontSize: 22, fontWeight: 800 }}>{g ? fmt(g.totalStaked, 0) : '…'} JOOB</div></div>
        <div style={card}><div style={{ opacity: 0.6, fontSize: 13 }}>Rewards this period</div><div style={{ fontSize: 22, fontWeight: 800 }}>{g ? (periodLive ? `${fmt(g.perPeriod, 0)} JOOB` : '-') : '…'}</div></div>
        <div style={card}><div style={{ opacity: 0.6, fontSize: 13 }}>Period ends</div><div style={{ fontSize: 15, fontWeight: 700 }}>{g && periodLive ? fmtDate(g.periodFinish) : '-'}</div></div>
      </div>

      <div style={card}>
        {!account ? (
          <div style={{ textAlign: 'center' }}>
            <button style={btn(true, false)} onClick={() => connectWallet()}>Connect wallet</button>
          </div>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 16 }}>
              <div><div style={{ opacity: 0.6, fontSize: 13 }}>In your wallet</div><strong>{u ? fmt(u.wallet) : '…'} JOOB</strong></div>
              <div><div style={{ opacity: 0.6, fontSize: 13 }}>Staked</div><strong>{u ? fmt(u.staked) : '…'} JOOB</strong></div>
              <div><div style={{ opacity: 0.6, fontSize: 13 }}>Rewards earned</div><strong style={{ color: LIME }}>{u ? fmt(u.earned, 4) : '…'} JOOB</strong></div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              {['stake', 'unstake'].map((m) => (
                <button key={m} onClick={() => { setMode(m); setAmount(''); }} style={{ ...btn(mode === m, false), padding: '8px 14px' }}>
                  {m === 'stake' ? 'Stake' : 'Unstake'}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                value={amount} onChange={(e) => setAmount(e.target.value.replace(',', '.'))} inputMode="decimal" placeholder="Amount of JOOB"
                style={{ flex: '1 1 200px', padding: '12px 14px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(0,0,0,0.3)', color: 'inherit' }}
              />
              <button style={btn(false, !u)} disabled={!u} onClick={() => setAmount(ethers.formatUnits(max, STAKING.decimals))}>Max</button>
              {mode === 'stake' ? (
                <button style={btn(true, !open || !amountOk || !!busy)} disabled={!open || !amountOk || !!busy} onClick={doStake}>Stake</button>
              ) : (
                <button style={btn(true, !amountOk || !!busy)} disabled={!amountOk || !!busy} onClick={doRequest}>Request withdrawal</button>
              )}
            </div>
            {mode === 'unstake' && (
              <p style={{ opacity: 0.7, fontSize: 13, margin: '8px 0 0' }}>
                Unstaked JOOB stop earning right away and can be withdrawn after {cooldownDays} days. A new request restarts the delay for the total.
              </p>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
              <button style={btn(false, !u || u.earned === 0n || !!busy)} disabled={!u || u.earned === 0n || !!busy} onClick={doClaim}>Claim rewards</button>
              {u && u.pending > 0n && (
                <button style={btn(pendingReady, !pendingReady || !!busy)} disabled={!pendingReady || !!busy} onClick={doComplete}>
                  {pendingReady ? `Withdraw ${fmt(u.pending)} JOOB` : `${fmt(u.pending)} JOOB ready on ${fmtDate(u.readyAt)}`}
                </button>
              )}
            </div>
          </>
        )}
        {busy && <p style={{ marginTop: 12, color: LIME }}>{busy}</p>}
        {msg && <p style={{ marginTop: 12, color: msg.err ? '#facc15' : GREEN }}>{msg.text}</p>}
      </div>

      <p style={{ opacity: 0.6, fontSize: 13, marginTop: 16 }}>
        Staked JOOB count toward your escrow fee refund tier. Contract:{' '}
        <a href={`https://bscscan.com/address/${addr}`} target="_blank" rel="noopener noreferrer" style={{ color: GREEN }}>
          {addr.slice(0, 6)}…{addr.slice(-4)}
        </a>
      </p>
    </div>
  );
}
