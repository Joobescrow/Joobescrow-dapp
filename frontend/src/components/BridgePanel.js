'use client';

// Bridge JoobEscrow (LI.FI, aucun ecran LI.FI), sur le propre wallet de l'utilisateur :
// - « in »  : n'importe quel token des 7 chaines EVM -> USDT/USDC sur BNB Chain (avant un escrow) ;
// - « out » : USDT/USDC sur BNB Chain -> le token et la chaine choisis (apres un escrow).
// Aucun contrat JoobEscrow touche. Utilise seul (page /bridge) ou dans la fenetre de depot.
import { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { useAppKit, useAppKitNetwork, useAppKitProvider } from '@reown/appkit/react';
import { bsc, mainnet, arbitrum, base, polygon, optimism, avalanche } from '@reown/appkit/networks';
import { useWeb3 } from '../context/Web3Context';
import { TOKEN_ADDRESSES, ERC20_ABI } from '../config/contract';
import { TOPUP_REFUEL_BELOW_BNB, TOPUP_REFUEL_USD } from '../config/crossChainTopUp';
import { BSC_CHAIN_ID, lifiReadClient, makeLifiClient, progressOf, quoteCost } from '../lib/crosschain/lifi';
import { useSourceBalance } from '../lib/crosschain/hooks';
import { NATIVE, useCatalog } from '../lib/crosschain/sources';
import { prepareCardOnramp, openOnrampLink, isCardRow } from './CardOnramp';
import { CARD_ONRAMP_ENABLED, CARD_ONRAMP_MIN_USD } from '../config/cardOnramp';
import { bridgeOutQuote, hasRefuel, runTopUp, topUpQuote } from '../lib/crosschain/topup';
import { isUserRejection, walletErrorMessage } from '../lib/walletErrors';
import TokenPicker, { TokenLogo } from './TokenPicker';
import './CreateEscrowModal.css';

const NETWORKS_BY_ID = Object.fromEntries([bsc, mainnet, arbitrum, base, polygon, optimism, avalanche].map((n) => [n.id, n]));
const PROGRESS = {
  approve: 'Approve the token in your wallet…',
  confirm: 'Confirm in your wallet…',
  bridging: 'Bridging… (1–3 min)',
  finalizing: 'Receiving on the destination network…',
};

// Montant saisi en unites de 18 decimales (USDT/USDC sur BSC) ; 0n si vide ou invalide.
function toWei(amount) {
  const n = Number(amount);
  if (!amount || !Number.isFinite(n) || n <= 0) return 0n;
  try { return ethers.parseUnits(amount, 18); } catch { return 0n; }
}

const fmt = (n, digits = 4) => Number(n).toLocaleString('en-US', { maximumFractionDigits: digits });

export default function BridgePanel({
  initialDirection = 'in',
  lockDirection = false,
  initialMethod = 'crypto',
  initialStable = 'USDT',
  initialAmount = '',
  initialCardUsd = '',
  closeLabel = 'Close',
  doneAction = null,
  onClose,
  onDone,
}) {
  const { account, readProvider, provider } = useWeb3();
  const { open } = useAppKit();
  const { walletProvider } = useAppKitProvider('eip155');
  const { chainId, switchNetwork } = useAppKitNetwork();
  const [direction, setDirection] = useState(initialDirection);
  const [stable, setStable] = useState(initialStable === 'USDC' ? 'USDC' : 'USDT');
  const [amount, setAmount] = useState(initialAmount ? String(initialAmount) : '');
  // in : token de depart ; out : token d'arrivee.
  const [other, setOther] = useState(null);
  const [picking, setPicking] = useState(false);
  const [bnb, setBnb] = useState(null);
  const [stableBal, setStableBal] = useState(null);
  const [quoteState, setQuoteState] = useState({ key: '', status: 'idle' });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const [tick, setTick] = useState(0);
  // Entree : crypto (token d'une chaine) ou carte (ETH sur Base achete chez Transak, puis converti ici).
  const [method, setMethod] = useState(initialDirection === 'in' && initialMethod === 'card' && CARD_ONRAMP_ENABLED ? 'card' : 'crypto');
  const [cardUsdText, setCardUsdText] = useState(initialCardUsd ? String(initialCardUsd) : '');
  const [cardOpened, setCardOpened] = useState(false);
  const isIn = direction === 'in';

  // Soldes sur BSC : BNB (gas a ajouter a l'arrivee) et USDT/USDC (montant envoyable en sortie).
  useEffect(() => {
    const p = readProvider || provider;
    if (!p || !account) return undefined;
    let alive = true;
    p.getBalance(account).then((b) => { if (alive) setBnb(b); }).catch(() => {});
    new ethers.Contract(TOKEN_ADDRESSES[stable], ERC20_ABI, p).balanceOf(account)
      .then((b) => { if (alive) setStableBal(b); }).catch(() => {});
    return () => { alive = false; };
  }, [account, readProvider, provider, stable, tick]);
  // BNB sur BNB Chain comme source (achat par carte, puis conversion) : meme chaine, le BNB restant
  // paie le gas de l'escrow, donc aucun gas a livrer.
  const bscNativeSource = isIn && other && other.chainId === BSC_CHAIN_ID && other.address.toLowerCase() === NATIVE;
  const refuelUsd = bscNativeSource ? 0 : bnb === null || bnb < ethers.parseEther(TOPUP_REFUEL_BELOW_BNB) ? TOPUP_REFUEL_USD : 0;
  const catalog = useCatalog();
  const bnbRow = catalog?.rows.find((r) => r.chainId === BSC_CHAIN_ID && r.address.toLowerCase() === NATIVE);

  const amountWei = toWei(amount);
  // Sortie vers le meme token sur BSC : rien a faire.
  const sameAsStable = other && other.chainId === BSC_CHAIN_ID && other.address.toLowerCase() === TOKEN_ADDRESSES[stable].toLowerCase();
  const outTooMuch = !isIn && stableBal !== null && amountWei > stableBal;

  let params = null;
  if (account && other && amountWei > 0n && !(isIn && method === 'card')) {
    if (isIn && !other.direct) {
      params = { kind: 'in', fromChainId: other.chainId, fromToken: other.address, toToken: TOKEN_ADDRESSES[stable], amountWei, account, refuelUsd };
    } else if (!isIn && !sameAsStable && !outTooMuch) {
      params = { kind: 'out', fromToken: TOKEN_ADDRESSES[stable], amountWei, toChainId: other.chainId, toToken: other.address, account };
    }
  }
  const key = params ? Object.values(params).map(String).join(':') : '';
  const getQuoteFor = (client, p, signal) => (p.kind === 'in' ? topUpQuote(client, p, signal) : bridgeOutQuote(client, p, signal));

  // Devis en direct (avec un delai), annule a chaque nouvelle saisie.
  useEffect(() => {
    if (!params) return undefined;
    const ctrl = new AbortController();
    const id = setTimeout(() => {
      getQuoteFor(lifiReadClient(), params, ctrl.signal)
        .then((step) => { if (!ctrl.signal.aborted) setQuoteState({ key, status: 'ok', step }); })
        .catch(() => { if (!ctrl.signal.aborted) setQuoteState({ key, status: 'error' }); });
    }, 500);
    return () => { ctrl.abort(); clearTimeout(id); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const route = !params ? { status: 'idle' } : quoteState.key === key ? quoteState : { status: 'loading' };
  const sourceBalance = useSourceBalance(isIn && other && !other.direct ? other : null, account, tick);

  const switchToChain = async (id) => {
    const network = NETWORKS_BY_ID[id];
    if (!network) throw new Error(`Unsupported network ${id}`);
    await switchNetwork(network);
  };

  // MAX en entree : le montant saisi est ce qu'on recoit en USDT/USDC. On convertit le solde source
  // au cours LI.FI, moins une marge pour les frais (3 %), le gas envoye sur BSC et, pour un token natif,
  // le gas de la transaction de depart. Le devis affiche ensuite le cout exact.
  let maxIn = null;
  if (isIn && other && !other.direct && sourceBalance !== undefined && other.priceUSD > 0) {
    const native = other.address === NATIVE;
    const usd = Number(ethers.formatUnits(sourceBalance, other.decimals)) * other.priceUSD;
    const max = Math.floor((usd * 0.95 - refuelUsd - (native ? (other.chainId === 1 ? 0.5 : other.chainId === BSC_CHAIN_ID ? 0.5 : 0.1) : 0)) * 100) / 100;
    maxIn = max > 0 ? max.toFixed(2) : '0';
  }

  const reset = () => { setOther(null); setAmount(''); setError(''); setDone(null); };

  const byCard = CARD_ONRAMP_ENABLED && isIn && method === 'card';
  const cardUsd = Number(cardUsdText);
  const cardRow = catalog?.rows.find(isCardRow);
  const handleCard = async () => {
    if (!account || !cardRow?.priceUSD || !(cardUsd >= CARD_ONRAMP_MIN_USD)) return;
    setBusy('Opening card payment…'); setError('');
    const win = window.open('about:blank', '_blank');
    try {
      const data = await prepareCardOnramp({ receiver: account, usd: cardUsd, ethPriceUsd: cardRow.priceUSD });
      openOnrampLink(win, data.link);
      setCardOpened(true);
      setOther(cardRow);
      setAmount(initialAmount ? String(initialAmount) : '');
      setMethod('crypto');
    } catch {
      win?.close();
      setError('Card payment is not available right now. Please try again later.');
    } finally {
      setBusy('');
    }
  };

  const handleRun = async () => {
    if (!params || !walletProvider) return;
    setError(''); setDone(null);
    const startChain = isIn ? other.chainId : BSC_CHAIN_ID;
    try {
      if (Number(chainId) !== startChain) {
        setBusy(`Switch to ${isIn ? other.chainName : 'BNB Chain'} in your wallet…`);
        await switchToChain(startChain);
      }
      setBusy('Getting the best route…');
      const client = makeLifiClient(walletProvider, account, switchToChain);
      let step = await getQuoteFor(client, params);
      // Le devis affiche promettait du BNB pour le gas : on n'execute pas un devis qui l'a perdu.
      if (isIn && route.status === 'ok' && hasRefuel(route.step) && !hasRefuel(step)) {
        step = await getQuoteFor(client, params);
        if (!hasRefuel(step)) throw new Error('NO_REFUEL');
      }
      setBusy(PROGRESS.confirm);
      const result = await runTopUp(client, step, (r) => setBusy(PROGRESS[progressOf(r)] ?? PROGRESS.confirm));
      const completedAmount = amount;
      const completedStable = stable;
      const actions = result.steps.flatMap((s) => s.execution?.actions ?? []);
      const recv = actions.find((a) => a.type === 'RECEIVING_CHAIN' && a.txHash) ?? [...actions].reverse().find((a) => a.txHash);
      const donePayload = {
        direction,
        amount: completedAmount,
        sym: completedStable,
        outSym: other.symbol,
        outChain: other.chainName,
        link: recv?.txLink,
        gas: isIn && hasRefuel(step),
      };
      setDone({ link: recv?.txLink, gas: donePayload.gas, dest: isIn ? 'BNB Chain' : other.chainName, sym: isIn ? completedStable : other.symbol, amount: completedAmount, stable: completedStable });
      setAmount('');
      setTick((n) => n + 1);
      // Entree : retour sur BSC pour le depot de l'escrow qui suit.
      if (isIn) { try { await switchToChain(BSC_CHAIN_ID); } catch { /* le wallet garde la main */ } }
      onDone?.(donePayload);
    } catch (err) {
      console.error('[Bridge]', err);
      if (err?.message === 'NO_REFUEL') setError('The route changed and no longer includes BNB for gas. Try again in a moment, or with a slightly lower amount.');
      else if (!isUserRejection(err)) setError(walletErrorMessage(err));
    } finally {
      setBusy('');
    }
  };

  let cta = isIn ? `Get ${stable} on BNB Chain` : 'Send out of BNB Chain';
  let disabled = Boolean(busy);
  let onClick = handleRun;
  if (busy) cta = busy;
  else if (!account) { cta = 'Connect wallet'; onClick = () => open(); }
  else if (byCard) {
    onClick = handleCard;
    if (cardUsdText === '') { cta = 'Enter an amount'; disabled = true; }
    else if (!(cardUsd >= CARD_ONRAMP_MIN_USD)) { cta = `Minimum $${CARD_ONRAMP_MIN_USD}`; disabled = true; }
    else cta = `Buy with card · $${cardUsd}`;
  }
  else if (!other) { cta = isIn ? 'Choose where your funds are' : 'Choose what you receive'; disabled = true; }
  else if (isIn && other.direct) { cta = `Your ${other.direct} is already on BNB Chain`; disabled = true; }
  else if (sameAsStable) { cta = 'Choose another token or network'; disabled = true; }
  else if (amountWei === 0n) { cta = 'Enter an amount'; disabled = true; }
  else if (outTooMuch) { cta = `Not enough ${stable} on BNB Chain`; disabled = true; }
  else if (route.status === 'loading') { cta = 'Getting the best route…'; disabled = true; }
  else if (route.status === 'error') { cta = 'No route for this amount'; disabled = true; }

  const cost = isIn && route.status === 'ok' ? quoteCost(route.step) : null;
  const out = !isIn && route.status === 'ok'
    ? Number(route.step.estimate.toAmount) / 10 ** route.step.action.toToken.decimals
    : null;

  const otherButton = (
    <button type="button" className="btn btn-app-secondary" onClick={() => setPicking(true)} style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', justifyContent: 'flex-start' }}>
      {other ? (
        <>
          <TokenLogo src={other.logoURI} badge={other.chainLogoURI} size={24} />
          <span>{other.symbol} on {other.chainName}</span>
        </>
      ) : 'Choose token and network ▾'}
    </button>
  );
  const stableInput = (label) => (
    <div className="form-group">
      <label>{label}</label>
      <div style={{ display: 'flex', gap: '8px' }}>
        <input
          type="text"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(',', '.').replace(/[^0-9.]/g, ''))}
          placeholder="Amount"
          aria-label={label}
          style={{ flex: 1 }}
        />
        <select value={stable} onChange={(e) => setStable(e.target.value)} aria-label="Stablecoin on BNB Chain" style={{ width: '110px' }}>
          <option value="USDT">USDT</option>
          <option value="USDC">USDC</option>
        </select>
      </div>
      {!isIn && stableBal !== null && account && (
        <p className="form-hint tabular-nums">
          Balance on BNB Chain: {fmt(ethers.formatEther(stableBal), 2)} {stable}{' '}
          <button type="button" className="form-label-link" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }} onClick={() => setAmount(ethers.formatEther(stableBal))}>MAX</button>
        </p>
      )}
    </div>
  );

  return (
    <>
      <h2>{isIn ? `Get ${stable} on BNB Chain` : 'Bridge out of BNB Chain'}</h2>
      <div className="modal-body">
        {!lockDirection && (
          <div className="bp-tabs" role="tablist" aria-label="Direction">
            {[['in', 'Into BNB Chain'], ['out', 'Out of BNB Chain']].map(([d, label]) => (
              <button
                key={d}
                type="button"
                role="tab"
                aria-selected={direction === d}
                className={`bp-tab ${direction === d ? 'bp-tab-active' : ''}`}
                onClick={() => { if (!busy && d !== direction) { setDirection(d); reset(); } }}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <p className="form-hint" style={{ marginTop: 0, marginBottom: '16px' }}>
          {isIn
            ? (byCard ? `Your card buys ETH on Base, so you never have to deal with gas fees: one signature turns it into ${stable} on BNB Chain, with gas for your escrow included.` : `Receive ${stable} on your own wallet on BNB Chain from BNB, Ethereum, Arbitrum, Base, Polygon, Optimism or Avalanche.`)
            : `Send ${stable} from your wallet on BNB Chain and receive the token of your choice on another network, on the same wallet.`}
        </p>

        {isIn && CARD_ONRAMP_ENABLED && (
          <div className="bp-tabs bp-tabs-sub" role="tablist" aria-label="Payment method">
            {[['crypto', 'With Crypto'], ['card', 'With Card']].map(([m, label]) => (
              <button key={m} type="button" role="tab" aria-selected={method === m}
                className={`bp-tab ${method === m ? 'bp-tab-active' : ''}`}
                onClick={() => { if (!busy) { setMethod(m); setError(''); } }}>
                {label}
              </button>
            ))}
          </div>
        )}

        {byCard ? (
          <div className="form-group">
            <label>You pay by card ($) · minimum ${CARD_ONRAMP_MIN_USD}</label>
            <input
              type="text" inputMode="decimal" value={cardUsdText} placeholder="Amount"
              onChange={(e) => { setCardUsdText(e.target.value.replace(',', '.').replace(/[^0-9.]/g, '')); setError(''); }}
              aria-label="Amount to pay by card in USD"
            />
            <p className="form-hint">Powered by Transak · Card fees apply, lower on larger amounts.</p>
          </div>
        ) : isIn ? (
          <>
            {cardOpened && other?.chainId === cardRow?.chainId && (
              <p className="form-hint" style={{ color: '#a3e635' }}>
                {initialAmount
                  ? `Card payment opened. Your ETH on Base arrives in a few minutes: ${initialAmount} ${stable} is prefilled below (or click MAX), with a little BNB for gas included.`
                  : `Card payment opened. Your ETH on Base arrives in a few minutes: then click MAX and get ${stable}, with a little BNB for gas included.`}
              </p>
            )}
            {stableInput('You receive on BNB Chain')}
            <div className="form-group">
              <label>Your funds are</label>
              {otherButton}
              {other && !other.direct && sourceBalance !== undefined && (
                <p className="form-hint tabular-nums">
                  {maxIn !== null ? (
                    // Clic sur le solde (ou MAX) : remplit le montant maximum recevable.
                    <button type="button" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'inherit', font: 'inherit' }} onClick={() => { setAmount(maxIn === '0' ? '' : maxIn); setError(maxIn === '0' ? 'This balance is too low to cover the bridge fees.' : ''); }} title="Fill the most you can receive with this balance">
                      Balance: {fmt(ethers.formatUnits(sourceBalance, other.decimals))} {other.symbol} <span className="form-label-link">MAX</span>
                    </button>
                  ) : (
                    <>Balance: {fmt(ethers.formatUnits(sourceBalance, other.decimals))} {other.symbol}</>
                  )}
                </p>
              )}
            </div>
          </>
        ) : (
          <>
            {stableInput('You send from BNB Chain')}
            <div className="form-group">
              <label>You receive</label>
              {otherButton}
            </div>
          </>
        )}

        {cost && (
          <p className="form-hint tabular-nums">
            You send ≈ {fmt(cost.fromAmount)} {other.symbol} (≈ ${cost.usd.toFixed(2)} incl. fees).
            {hasRefuel(route.step)
              ? ' Includes a little BNB for gas on BNB Chain.'
              : refuelUsd > 0 && ' This route adds no BNB: you will need a little BNB on BNB Chain to create your escrow.'}
          </p>
        )}
        {out !== null && (
          <p className="form-hint tabular-nums">
            You receive ≈ {fmt(out)} {other.symbol} on {other.chainName}, fees included.
          </p>
        )}
        {route.status === 'error' && (
          <p className="form-hint is-error">No route for this amount on this network. Bridges need a minimum of a few dollars: try a higher amount.</p>
        )}
        {error && <p className="form-hint is-error">{error}</p>}
        {done && (
          <p className="form-hint" style={{ color: '#a3e635' }}>
            {done.sym} received on {done.dest}{done.gas ? ', with a little BNB for gas' : ''}.
            {isIn && !doneAction && ' You can now create your escrow with "Pay someone".'}
            {done.link && <> <a href={done.link} target="_blank" rel="noopener noreferrer">View transaction ↗</a></>}
          </p>
        )}
      </div>

      <div className="modal-actions">
        {onClose && <button type="button" className="btn btn-app-secondary" onClick={onClose} disabled={Boolean(busy)}>{closeLabel}</button>}
        {done && doneAction ? (
          <button
            type="button"
            className="btn btn-app-primary"
            onClick={() => doneAction.onClick({ amount: done.amount, sym: done.stable })}
          >
            {doneAction.label}
          </button>
        ) : (
          <button type="button" className="btn btn-app-primary" onClick={onClick} disabled={disabled}>{cta}</button>
        )}
      </div>
      {picking && <TokenPicker onClose={() => setPicking(false)} onPick={(s) => { setOther(s); setPicking(false); setError(''); setDone(null); }} />}
    </>
  );
}
