'use client';

// « Funds on another chain? » : recoit des USDT/USDC sur le propre wallet BSC de l'utilisateur
// depuis une autre chaine EVM, via LI.FI (aucun ecran LI.FI). Ensuite, l'utilisateur cree son
// escrow comme d'habitude : le contrat V4 n'est pas touche. Module isole : il ne lit ni ne
// modifie le formulaire d'escrow ; il signale seulement la fin pour rafraichir les soldes.
import { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { useAppKitNetwork, useAppKitProvider } from '@reown/appkit/react';
import { bsc, mainnet, arbitrum, base, polygon, optimism, avalanche } from '@reown/appkit/networks';
import { useWeb3 } from '../context/Web3Context';
import { TOKEN_ADDRESSES } from '../config/contract';
import { TOPUP_REFUEL_BELOW_BNB, TOPUP_REFUEL_USD } from '../config/crossChainTopUp';
import { lifiReadClient, makeLifiClient, progressOf, quoteCost } from '../lib/crosschain/lifi';
import { useSourceBalance } from '../lib/crosschain/hooks';
import { hasRefuel, runTopUp, topUpQuote } from '../lib/crosschain/topup';
import { isUserRejection, walletErrorMessage } from '../lib/walletErrors';
import TokenPicker, { TokenLogo } from './TokenPicker';
import './CreateEscrowModal.css';

const NETWORKS_BY_ID = Object.fromEntries([bsc, mainnet, arbitrum, base, polygon, optimism, avalanche].map((n) => [n.id, n]));
const PROGRESS = {
  approve: 'Approve the token in your wallet…',
  confirm: 'Confirm in your wallet…',
  bridging: 'Bridging to BNB Smart Chain… (1–3 min)',
  finalizing: 'Receiving on BNB Smart Chain…',
};

// Montant saisi en unites de 18 decimales (USDT/USDC sur BSC) ; 0n si vide ou invalide.
function toWei(amount) {
  const n = Number(amount);
  if (!amount || !Number.isFinite(n) || n <= 0) return 0n;
  try { return ethers.parseUnits(amount, 18); } catch { return 0n; }
}

export default function TopUpFromChainModal({ onClose, onDone }) {
  const { account, readProvider, provider } = useWeb3();
  const { walletProvider } = useAppKitProvider('eip155');
  const { chainId, switchNetwork } = useAppKitNetwork();
  const [target, setTarget] = useState('USDT');
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState(null);
  const [picking, setPicking] = useState(false);
  const [bnb, setBnb] = useState(null);
  const [quoteState, setQuoteState] = useState({ key: '', status: 'idle' });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const [tick, setTick] = useState(0);

  // BNB deja present sur BSC : sinon on ajoute un peu de gas avec les fonds.
  useEffect(() => {
    const p = readProvider || provider;
    if (!p || !account) return undefined;
    let alive = true;
    p.getBalance(account).then((b) => { if (alive) setBnb(b); }).catch(() => {});
    return () => { alive = false; };
  }, [account, readProvider, provider, tick]);
  const refuelUsd = bnb === null || bnb < ethers.parseEther(TOPUP_REFUEL_BELOW_BNB) ? TOPUP_REFUEL_USD : 0;

  const amountWei = toWei(amount);

  const params = source && !source.direct && account && amountWei > 0n
    ? { fromChainId: source.chainId, fromToken: source.address, toToken: TOKEN_ADDRESSES[target], amountWei, account, refuelUsd }
    : null;
  const key = params ? [params.fromChainId, params.fromToken, params.toToken, params.amountWei, params.account, params.refuelUsd].join(':') : '';

  // Devis en direct (avec un delai), annule a chaque nouvelle saisie.
  useEffect(() => {
    if (!params) return undefined;
    const ctrl = new AbortController();
    const id = setTimeout(() => {
      topUpQuote(lifiReadClient(), params, ctrl.signal)
        .then((step) => { if (!ctrl.signal.aborted) setQuoteState({ key, status: 'ok', step }); })
        .catch(() => { if (!ctrl.signal.aborted) setQuoteState({ key, status: 'error' }); });
    }, 500);
    return () => { ctrl.abort(); clearTimeout(id); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const route = !params ? { status: 'idle' } : quoteState.key === key ? quoteState : { status: 'loading' };
  const cost = route.status === 'ok' ? quoteCost(route.step) : null;
  const sourceBalance = useSourceBalance(source && !source.direct ? source : null, account, tick);

  const switchToChain = async (id) => {
    const network = NETWORKS_BY_ID[id];
    if (!network) throw new Error(`Unsupported network ${id}`);
    await switchNetwork(network);
  };

  const handleTopUp = async () => {
    if (!params || !walletProvider) return;
    setError(''); setDone(null);
    try {
      if (Number(chainId) !== source.chainId) {
        setBusy(`Switch to ${source.chainName} in your wallet…`);
        await switchToChain(source.chainId);
      }
      setBusy('Getting the best route…');
      const client = makeLifiClient(walletProvider, account, switchToChain);
      const step = await topUpQuote(client, params);
      setBusy(PROGRESS.confirm);
      const result = await runTopUp(client, step, (r) => setBusy(PROGRESS[progressOf(r)] ?? PROGRESS.confirm));
      const actions = result.steps.flatMap((s) => s.execution?.actions ?? []);
      const recv = actions.find((a) => a.type === 'RECEIVING_CHAIN' && a.txHash) ?? [...actions].reverse().find((a) => a.txHash);
      setDone({ link: recv?.txLink, gas: hasRefuel(step) });
      setAmount('');
      setTick((n) => n + 1);
      // Retour sur BSC pour le depot de l'escrow qui suit.
      try { await switchToChain(bsc.id); } catch { /* le wallet garde la main */ }
      onDone?.();
    } catch (err) {
      console.error('[TopUp]', err);
      if (!isUserRejection(err)) setError(walletErrorMessage(err));
    } finally {
      setBusy('');
    }
  };

  let cta = `Get ${target} on BNB Chain`;
  let disabled = Boolean(busy);
  if (busy) cta = busy;
  else if (!account) { cta = 'Connect your wallet first'; disabled = true; }
  else if (!source) { cta = 'Choose where your funds are'; disabled = true; }
  else if (source.direct) { cta = `Your ${source.direct} is already on BNB Chain`; disabled = true; }
  else if (amountWei === 0n) { cta = 'Enter an amount'; disabled = true; }
  else if (route.status === 'loading') { cta = 'Getting the best route…'; disabled = true; }
  else if (route.status === 'error') { cta = 'No route for this amount'; disabled = true; }

  return (
    <div className="modal-overlay">
      <div className="modal-content is-form" style={{ maxWidth: '520px' }}>
        <h2>Funds on another chain?</h2>
        <div className="modal-body">
          <p className="form-hint" style={{ marginTop: 0, marginBottom: '16px' }}>
            Receive {target} on your own wallet on BNB Chain from Ethereum, Arbitrum, Base, Polygon, Optimism or Avalanche.
            Then create your escrow as usual.
          </p>

          <div className="form-group">
            <label>You receive on BNB Chain</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(',', '.').replace(/[^0-9.]/g, ''))}
                placeholder="Amount"
                aria-label="Amount to receive"
                style={{ flex: 1 }}
              />
              <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Token to receive" style={{ width: '110px' }}>
                <option value="USDT">USDT</option>
                <option value="USDC">USDC</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Your funds are</label>
            <button type="button" className="btn btn-app-secondary" onClick={() => setPicking(true)} style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', justifyContent: 'flex-start' }}>
              {source ? (
                <>
                  <TokenLogo src={source.logoURI} badge={source.chainLogoURI} size={24} />
                  <span>{source.symbol} on {source.chainName}</span>
                </>
              ) : 'Choose token and network ▾'}
            </button>
            {source && !source.direct && sourceBalance !== undefined && (
              <p className="form-hint tabular-nums">Balance: {Number(ethers.formatUnits(sourceBalance, source.decimals)).toLocaleString('en-US', { maximumFractionDigits: 4 })} {source.symbol}</p>
            )}
          </div>

          {cost && (
            <p className="form-hint tabular-nums">
              You send ≈ {cost.fromAmount.toLocaleString('en-US', { maximumSignificantDigits: 5 })} {source.symbol} (≈ ${cost.usd.toFixed(2)} incl. fees).
              {hasRefuel(route.step) && ' Includes a little BNB for gas on BNB Chain.'}
            </p>
          )}
          {route.status === 'error' && (
            <p className="form-hint is-error">No route for this amount from this network. Bridges need a minimum of a few dollars: try a higher amount.</p>
          )}
          {error && <p className="form-hint is-error">{error}</p>}
          {done && (
            <p className="form-hint" style={{ color: '#a3e635' }}>
              {target} received on BNB Chain{done.gas ? ', with a little BNB for gas' : ''}. You can now close this window and click &quot;Pay someone&quot;.
              {done.link && <> <a href={done.link} target="_blank" rel="noopener noreferrer">View transaction ↗</a></>}
            </p>
          )}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-app-secondary" onClick={onClose} disabled={Boolean(busy)}>Close</button>
          <button type="button" className="btn btn-app-primary" onClick={handleTopUp} disabled={disabled}>{cta}</button>
        </div>
      </div>
      {picking && <TokenPicker onClose={() => setPicking(false)} onPick={(s) => { setSource(s); setPicking(false); setError(''); setDone(null); }} />}
    </div>
  );
}
