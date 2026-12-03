'use client';

import { useState, useEffect } from 'react';
import { useWeb3 } from '../context/Web3Context';
import { useNiche } from '../context/NicheContext';
import { useToast } from '../context/ToastContext';
import { useAppKit } from '@reown/appkit/react';
import { isUserRejection, walletErrorMessage } from '../lib/walletErrors';
import { ethers } from 'ethers';
import { ESCROW_ABI, TOKEN_ADDRESSES, ERC20_ABI } from '../config/contract';
import { buildCreateData, REF_MAX_LENGTH, REF_PATTERN } from '../lib/escrowReference';
import { buildCreateDataWithKol } from '../lib/escrowReference';
import { kolFromStorage, KOL_STORAGE_KEY } from '../lib/kolFlag';
import kolProgram from '../config/kolProgram.json';
import { gasHelp } from '../config/gas';
import { tierForUnits, FEE_MIN_USD, FEE_MAX_USD, FEE_RANGE_MESSAGE, PAID_TOKENS } from '../config/feeTiers';
import { checkTierOnChain, TIER_CHECK_MESSAGES } from '../lib/feeTierCheck';
import { telegramAlertsUrl } from '../config/links';
import { PAY_LINK_TOPUP_ENABLED, TOPUP_ENABLED, TOPUP_SHORTFALL_MARGIN_USD, TOPUP_REFUEL_USD } from '../config/crossChainTopUp';
import { CARD_ONRAMP_ENABLED, CARD_ONRAMP_MIN_USD, CARD_ONRAMP_FEE_BUFFER_BPS } from '../config/cardOnramp';
import BridgePanel from './BridgePanel';
import { funnel, FUNNEL, usdBand } from '../lib/funnel';
import './CreateEscrowModal.css';

// Montant saisi -> unites du token (bigint), ou null si invalide. USDT et USDC BEP-20 : 18 decimales.
const TOKEN_DECIMALS = 18;
function toUnits(value) {
  try {
    const u = ethers.parseUnits(String(value).trim(), TOKEN_DECIMALS);
    return u > 0n ? u : null;
  } catch {
    return null;
  }
}
const fmt = (units) => Number(ethers.formatUnits(units, TOKEN_DECIMALS)).toLocaleString('en-US', { maximumFractionDigits: 2 });

export default function CreateEscrowModal({
  onClose,
  onSuccess,
  onBalanceUpdated,
  prefilledProvider = '',
  prefilledAmount = '',
  prefilledToken = '',
  prefilledReference = '',
  payRequest = null,
}) {
  const { account, signer, ensureCorrectChain, readProvider } = useWeb3();
  const { open } = useAppKit();
  const niche = useNiche();
  const { showToast } = useToast();

  const initialProvider = payRequest?.provider || prefilledProvider || '';
  const initialAmount = payRequest?.amount || prefilledAmount || '';
  const initialRef = payRequest?.reference || prefilledReference || '';

  const [providerAddr, setProviderAddr] = useState(initialProvider);
  const [amount, setAmount] = useState(initialAmount);
  const [timeoutDays, setTimeoutDays] = useState(3);
  // Etape du parcours : formulaire de creation ouvert (depuis un lien de paiement ou non).
  useEffect(() => { funnel(FUNNEL.ESCROW_FORM_OPEN, { demo: niche.isDemo ? 'yes' : 'no', fromLink: payRequest ? 'yes' : 'no' }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Reference facultative gravee dans la transaction (lisible par tous, non modifiable).
  const [reference, setReference] = useState(initialRef);

  // Jetons proposes : grille par montant = USDT ou USDC (config/feeTiers.js) ; demo = ses propres jetons.
  const tokenChoices = niche.isDemo ? (niche.tokens || ['USDT']) : PAID_TOKENS;
  const initialToken = (payRequest?.token || prefilledToken) && tokenChoices.includes(payRequest?.token || prefilledToken)
    ? (payRequest?.token || prefilledToken)
    : tokenChoices[0];
  const [tokenSym, setTokenSym] = useState(initialToken);
  const tokenAddr = TOKEN_ADDRESSES[tokenSym];
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1); // 1: input, 2: approve, 3: create
  const [allowanceSufficient, setAllowanceSufficient] = useState(false);
  const [balanceState, setBalanceState] = useState(null); // { key, value, decimals }
  const [balanceTick, setBalanceTick] = useState(0);
  const [topUpMode, setTopUpMode] = useState(null); // null | 'card' | 'crypto'

  const [shareableLink, setShareableLink] = useState(null);

  // Detection d'un lien de paiement et de modification des valeurs initiales
  const isFromPayLink = Boolean(payRequest);
  const isModified = isFromPayLink && (
    providerAddr.trim().toLowerCase() !== (payRequest.provider || '').trim().toLowerCase() ||
    String(amount).trim() !== String(payRequest.amount || '').trim() ||
    tokenSym !== payRequest.token ||
    reference.trim() !== (payRequest.reference || '').trim()
  );

  const providerTrim = providerAddr.trim();
  const isSelfWallet = Boolean(account && providerTrim && account.toLowerCase() === providerTrim.toLowerCase());

  // Grille par montant (contrats payants) : le contrat cible depend du montant, pas de la categorie.
  // La demo garde son contrat et ses bornes.
  const isPaid = !niche.isDemo;
  const amountUnits = toUnits(amount);
  const tier = isPaid && amountUnits ? tierForUnits(amountUnits, TOKEN_DECIMALS) : null;
  // Resultat du controle on-chain du palier : { key, ok, bps?, reason? } ; key = palier + token + montant.
  const tierKey = tier ? `${tier.contract}|${tokenAddr}|${amountUnits}` : null;
  const [tierCheck, setTierCheck] = useState(null);
  const tierChecked = tierCheck && tierCheck.key === tierKey ? tierCheck : null;
  const targetContract = isPaid ? (tierChecked?.ok ? tier.contract : null) : niche.contractAddress;

  useEffect(() => {
    if (!tier || !tierKey) return;
    const reader = readProvider || signer;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const res = await checkTierOnChain(tier, tokenAddr, amountUnits, reader);
      if (!cancelled) setTierCheck({ key: tierKey, ...res });
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
    // tierKey resume tier, tokenAddr et amountUnits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tierKey, readProvider, signer]);

  // Aide au gas : si le prestataire n'a pas de BNB, proposer de lui en envoyer apres la creation
  // (transaction separee, facultative ; montant reduit en demo, ou le 2e wallet du testeur est souvent vide).
  const { topup: gasTopup, low: gasLow } = gasHelp(niche.isDemo);
  // Adresse dont le solde BNB est trop bas (l'option ne s'affiche que pour l'adresse saisie actuelle).
  const [lowGasAddr, setLowGasAddr] = useState(null);
  const [sendGas, setSendGas] = useState(true);
  const providerLowGas = Boolean(lowGasAddr) && lowGasAddr === providerTrim.toLowerCase();
  useEffect(() => {
    if (!readProvider || !ethers.isAddress(providerTrim)) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const bal = await readProvider.getBalance(providerTrim);
        if (!cancelled) setLowGasAddr(bal < ethers.parseEther(gasLow) ? providerTrim.toLowerCase() : null);
      } catch {
        if (!cancelled) setLowGasAddr(null);
      }
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [providerTrim, readProvider, gasLow]);

  // Lecture du solde ERC-20 du wallet connecte sur BNB Chain (detecte un manque de fonds avant depot).
  const balanceKey = account && tokenAddr ? `${account.toLowerCase()}|${tokenAddr.toLowerCase()}` : null;
  const walletBalance = balanceState && balanceState.key === balanceKey ? balanceState.value : null;
  const balanceDecimals = balanceState && balanceState.key === balanceKey ? balanceState.decimals : TOKEN_DECIMALS;

  useEffect(() => {
    let cancelled = false;
    const reader = readProvider || signer;
    if (!balanceKey || !reader) return () => { cancelled = true; };
    (async () => {
      try {
        const erc20 = new ethers.Contract(tokenAddr, ERC20_ABI, reader);
        let decimals = TOKEN_DECIMALS;
        try { decimals = Number(await erc20.decimals()); } catch { decimals = TOKEN_DECIMALS; }
        const bal = await erc20.balanceOf(account);
        if (!cancelled) setBalanceState({ key: balanceKey, value: bal, decimals });
      } catch {
        if (!cancelled) setBalanceState(null);
      }
    })();
    return () => { cancelled = true; };
  }, [balanceKey, account, tokenAddr, readProvider, signer, balanceTick]);

  // Verification reactive de l'allowance ERC-20 existante pour cocher l'etape 1 si suffisante.
  useEffect(() => {
    let cancelled = false;
    const num = parseFloat(amount);
    const reader = readProvider || signer;
    if (!account || !reader || !tokenAddr || !targetContract || !(num > 0)) {
      return () => { cancelled = true; };
    }
    (async () => {
      try {
        const erc20 = new ethers.Contract(tokenAddr, ERC20_ABI, reader);
        let decimals = 18;
        try {
          decimals = Number(await erc20.decimals());
        } catch {
          decimals = 18;
        }
        const parsedAmount = ethers.parseUnits(amount.toString(), decimals);
        const currentAllowance = await erc20.allowance(account, targetContract);
        if (!cancelled) {
          setAllowanceSufficient(currentAllowance >= parsedAmount);
        }
      } catch {
        if (!cancelled) setAllowanceSufficient(false);
      }
    })();
    return () => { cancelled = true; };
  }, [account, readProvider, signer, tokenAddr, targetContract, amount, balanceTick]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!signer) return;
    if (isPaid && !tier) {
      showToast('error', FEE_RANGE_MESSAGE);
      return;
    }

    if (!ethers.isAddress(providerAddr)) {
      showToast('error', `Please enter a valid ${niche.lexicon.provider.toLowerCase()} wallet address.`);
      return;
    }
    if (parseFloat(amount) <= 0) {
      showToast('error', "Amount must be greater than 0.");
      return;
    }
    if (account && providerAddr.toLowerCase() === account.toLowerCase()) {
      showToast('error', niche.isDemo
        ? "Use your second wallet's address as provider: the contract refuses the same wallet on both sides."
        : `The ${niche.lexicon.provider.toLowerCase()} must be a different wallet than yours.`);
      return;
    }
    if (!REF_PATTERN.test(reference)) {
      showToast('error', "Reference: letters, numbers, spaces, '-', '_' and '.' only.");
      return;
    }
    if (niche.minAmount && (parseFloat(amount) < niche.minAmount || parseFloat(amount) > niche.maxAmount)) {
      showToast('error', `Demo amount must be between ${niche.minAmount} and ${niche.maxAmount} ${tokenSym}.`);
      return;
    }

    setLoading(true);
    try {
      await ensureCorrectChain();

      // Contrat cible : relu on-chain juste avant d'envoyer quoi que ce soit (palier payant), sinon la demo.
      let escrowAddr = niche.contractAddress;
      if (isPaid) {
        const check = await checkTierOnChain(tier, tokenAddr, amountUnits, readProvider || signer);
        setTierCheck({ key: tierKey, ...check });
        if (!check.ok) {
          showToast('error', TIER_CHECK_MESSAGES[check.reason] || TIER_CHECK_MESSAGES.read);
          setLoading(false);
          return;
        }
        escrowAddr = tier.contract;
      }
      if (!escrowAddr) throw new Error('No escrow contract');

      const usdtRead = new ethers.Contract(tokenAddr, ERC20_ABI, readProvider || signer);
      let decimals = 18;
      try {
        decimals = Number(await usdtRead.decimals());
      } catch (err) {
        console.warn("Could not read decimals, defaulting to 18", err);
      }
      
      const parsedAmount = ethers.parseUnits(amount.toString(), decimals);
      
      const usdt = new ethers.Contract(tokenAddr, ERC20_ABI, signer);
      const currentAllowance = await usdt.allowance(account, escrowAddr);

      if (currentAllowance < parsedAmount) {
        setStep(2);
        const approveTx = await usdt.approve(escrowAddr, parsedAmount);
        await approveTx.wait();
        setAllowanceSufficient(true);
      }

      setStep(3);
      const contract = new ethers.Contract(escrowAddr, ESCROW_ABI, signer);
      // Flag KOL : seulement sur les contrats payants (la demo a 0 % est exclue), pour un clic valide,
      // actif et de moins de 30 jours. Sans KOL, l'appel d'origine ci-dessous reste inchange.
      let kolHandle = null;
      if (isPaid) {
        try { kolHandle = kolFromStorage(localStorage.getItem(KOL_STORAGE_KEY), kolProgram); } catch {}
      }
      const data = kolHandle
        ? buildCreateDataWithKol(contract.interface, [providerAddr, tokenAddr, parsedAmount, parseInt(timeoutDays) || 7], reference, kolHandle)
        : buildCreateData(contract.interface, [providerAddr, tokenAddr, parsedAmount, parseInt(timeoutDays) || 7], reference);
      const tx = await signer.sendTransaction({ to: escrowAddr, data });
      const receipt = await tx.wait();
      
      funnel(FUNNEL.ESCROW_CREATED, { demo: niche.isDemo ? 'yes' : 'no', fromLink: payRequest ? 'yes' : 'no', band: usdBand(amount) });
      let newEscrowId = null;
      for (const log of receipt.logs) {
        try {
          const parsed = contract.interface.parseLog({ topics: log.topics, data: log.data });
          if (parsed && parsed.name === 'EscrowCreated') {
            newEscrowId = parsed.args.escrowId.toString();
          }
        } catch(e) {}
      }

      // Envoi facultatif du gas au prestataire : un echec ne remet pas en cause l'escrow deja cree.
      if (providerLowGas && sendGas) {
        try {
          const gasTx = await signer.sendTransaction({ to: providerTrim, value: ethers.parseEther(gasTopup) });
          await gasTx.wait();
          showToast('success', `${gasTopup} BNB sent to the ${niche.lexicon.provider.toLowerCase()} for network fees.`);
        } catch (gasErr) {
          console.error(gasErr);
          if (!isUserRejection(gasErr)) showToast('error', 'Escrow created, but sending BNB failed. You can send it later from the escrow card.');
        }
      }

      if (newEscrowId) {
        // Build from the niche slug (always valid) rather than window.location.pathname,
        // which could be "/undefined" and produce a broken 404 link.
        // Page publique /deal : lisible sans wallet, avec un bouton pour ouvrir l'escrow dans l'app.
        // Les ids sont propres a chaque contrat : un escrow payant porte son contrat dans le lien (?c=).
        const base = `${window.location.origin}/deal/${niche.slug}/${newEscrowId}`;
        const link = isPaid ? `${base}?c=${escrowAddr}` : base;
        setShareableLink(link);
      } else {
        showToast('success', "Escrow created successfully!");
        onSuccess();
        onClose();
      }

    } catch (err) {
      console.error(err);
      const reason = walletErrorMessage(err);
      if (!isUserRejection(err)) {
        showToast('error', `Transaction Failed: ${reason}`);
      }
    }
    setLoading(false);
    setStep(1);
  };

  const copyLinkAndClose = () => {
    navigator.clipboard.writeText(shareableLink);
    showToast('success', "Link copied!");
    onSuccess();
    onClose();
  };

  const numAmount = parseFloat(amount);
  const hasValidAmount = amountUnits !== null;
  // Taux affiche = taux lu on-chain sur le contrat reellement utilise (0 pour la demo).
  const feeBps = isPaid ? (tierChecked?.ok ? tierChecked.bps : null) : 0;
  const feePct = feeBps == null ? null : feeBps / 100;
  const feeUnits = hasValidAmount && feeBps != null ? (amountUnits * BigInt(feeBps)) / 10000n : 0n;
  const netUnits = hasValidAmount ? amountUnits - feeUnits : 0n;
  // Etat du palier pour l'affichage (contrats payants uniquement).
  let tierNote = null;
  if (isPaid && amount !== '') {
    if (!tier) tierNote = { error: true, text: FEE_RANGE_MESSAGE };
    else if (!tierChecked) tierNote = { error: false, text: 'Checking the fee...' };
    else if (!tierChecked.ok) tierNote = { error: true, text: TIER_CHECK_MESSAGES[tierChecked.reason] || TIER_CHECK_MESSAGES.read };
    else tierNote = { error: false, text: `Fee ${feePct}% (${tier.label}), ${niche.lexicon.provider.toLowerCase()} receives ${fmt(netUnits)} ${tokenSym}` };
  }
  const canSubmit = !isPaid || Boolean(tierChecked?.ok);

  const step1Done = (hasValidAmount && allowanceSufficient) || step === 3;
  const step1Active = !step1Done && (step === 1 || step === 2);
  const step2Active = step === 3 || (step1Done && step === 1);

  // Solde insuffisant sur BNB Chain (contrats payants) : proposer carte ou autre reseau
  // en preremplissant le montant manquant + marge (config/crossChainTopUp.js et cardOnramp.js).
  const canShowTopUp = PAY_LINK_TOPUP_ENABLED && (CARD_ONRAMP_ENABLED || TOPUP_ENABLED);
  const requiredForBalance = hasValidAmount
    ? (balanceDecimals === TOKEN_DECIMALS ? amountUnits : (() => { try { return ethers.parseUnits(String(amount).trim(), balanceDecimals); } catch { return null; } })())
    : null;
  const needsTopUp = Boolean(
    canShowTopUp && isPaid && account && !isSelfWallet && requiredForBalance && walletBalance !== null && walletBalance < requiredForBalance
  );
  const missingUnits = needsTopUp ? requiredForBalance - walletBalance : 0n;
  const missingUsd = needsTopUp ? Number(ethers.formatUnits(missingUnits, balanceDecimals)) : 0;
  const bridgeReceiveAmount = needsTopUp
    ? (Math.ceil((missingUsd + TOPUP_SHORTFALL_MARGIN_USD) * 100) / 100).toFixed(2)
    : '';
  const cardUsdAmount = needsTopUp
    ? String(Math.max(CARD_ONRAMP_MIN_USD, Math.ceil((missingUsd * (10000 + CARD_ONRAMP_FEE_BUFFER_BPS)) / 10000 + TOPUP_REFUEL_USD)))
    : '';

  if (topUpMode) {
    return (
      <div className="modal-overlay">
        <div className="modal-content is-form" style={{ maxWidth: '520px' }}>
          <BridgePanel
            initialDirection="in"
            lockDirection
            initialMethod={topUpMode}
            initialStable={tokenSym}
            initialAmount={bridgeReceiveAmount}
            initialCardUsd={cardUsdAmount}
            closeLabel="Back to escrow"
            onClose={() => {
              setTopUpMode(null);
              setBalanceTick((n) => n + 1);
              onBalanceUpdated?.();
            }}
            onDone={() => {
              setBalanceTick((n) => n + 1);
              onBalanceUpdated?.();
              setTopUpMode(null);
              showToast('success', `${tokenSym} received on BNB Chain. You are ready to lock the escrow.`);
            }}
          />
        </div>
      </div>
    );
  }

  if (shareableLink) {
    return (
      <div className="modal-overlay">
        <div className="modal-content is-form">
          <h2>Escrow created and funded</h2>
          <div className="modal-body">
            <p className="text-gray-400 mb-4 text-sm">
              Your escrow is now locked on BNB Smart Chain. Send this link to the {niche.lexicon.provider.toLowerCase()} so they can review and accept the deal.
            </p>
            <div className="bg-black/50 border border-gray-700 p-3 rounded text-sm text-white mb-2 break-all" style={{ fontFamily: 'monospace' }}>
              {shareableLink}
            </div>
            {account && (
              <p className="text-gray-400 text-sm mt-3">
                Want to know when they accept?{' '}
                <a href={telegramAlertsUrl(account)} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--app-accent, #A3E635)' }}>
                  Get Telegram alerts ↗
                </a>
              </p>
            )}
          </div>
          <div className="modal-actions">
            <button className="btn btn-app-primary w-full" onClick={copyLinkAndClose}>
              Copy Link &amp; Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay">
      <div className="modal-content is-form">
        <h2>Create {niche.lexicon.escrow}</h2>
        <form onSubmit={handleSubmit}>
          {/* Corps defilant : le titre et les boutons restent toujours visibles */}
          <div className="modal-body">
          {isFromPayLink && (
            <div className={`pay-link-banner ${isModified ? 'is-modified' : 'is-requested'}`}>
              <div className="pay-link-banner-header">
                <span className="pay-link-badge">{isModified ? 'Request Modified' : 'Payment Request'}</span>
                <span className="pay-link-title">
                  {isModified ? 'You changed the requested details' : `Payment requested by the ${niche.lexicon.provider.toLowerCase()}: you pay, they get paid`}
                </span>
              </div>
              <div className="pay-link-address-row">
                <span className="pay-link-label">{niche.lexicon.provider} (gets paid):</span>
                <a
                  href={`https://bscscan.com/address/${payRequest.provider}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pay-link-address"
                  title="View provider on BscScan"
                >
                  {payRequest.provider}
                  <span className="pay-link-ext" aria-hidden="true"> ↗</span>
                </a>
              </div>
              <div className="pay-link-details">
                <span>Type of deal: <strong>{niche.name}</strong> ({niche.lexicon.client} pays, {niche.lexicon.provider} gets paid)</span>
              </div>
              {!isModified && (
                <div className="pay-link-details">
                  {payRequest.amount
                    ? <span>Requested: <strong>{payRequest.amount} {payRequest.token}</strong></span>
                    : <span>Amount: <strong>enter it below</strong> ({payRequest.token})</span>}
                  {payRequest.reference && <span>Reference: <strong>{payRequest.reference}</strong></span>}
                </div>
              )}
            </div>
          )}

          {isSelfWallet && (
            <div className="pay-link-warning">
              You are connected with the {niche.lexicon.provider.toLowerCase()}&apos;s wallet. To fund this escrow, switch to the {niche.lexicon.client.toLowerCase()}&apos;s wallet.
            </div>
          )}

          <div className="form-group">
            <div className="form-label-row">
              <label>Who are you paying? ({niche.lexicon.provider} wallet address)</label>
              {ethers.isAddress(providerTrim) && (
                <a
                  href={`https://bscscan.com/address/${providerTrim}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="form-label-link"
                  title="View on BscScan"
                >
                  View on BscScan ↗
                </a>
              )}
            </div>
            <input type="text" value={providerAddr} onChange={e=>setProviderAddr(e.target.value)} required placeholder="0x..." />
          </div>
          <div className="flex gap-4">
            <div className="form-group flex-1">
              <label>Amount ({tokenSym})</label>
              {tokenChoices.length > 1 && (
                <select value={tokenSym} onChange={e=>setTokenSym(e.target.value)} aria-label="Token" style={{ marginBottom: '8px', width: '100%' }}>
                  {tokenChoices.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              )}
              <input type="number" step="0.01" min={isPaid ? FEE_MIN_USD : niche.minAmount} max={isPaid ? FEE_MAX_USD : niche.maxAmount} value={amount} onChange={e=>setAmount(e.target.value)} required placeholder={niche.isDemo ? '1.00' : '100.00'} />
              {niche.isDemo && (
                <p className="form-hint">Demo: {niche.minAmount} to {niche.maxAmount} {tokenSym}, 0% fee.</p>
              )}
              {tierNote && (
                <p className={`form-hint ${tierNote.error ? 'is-error' : 'is-fee'}`} aria-live="polite">{tierNote.text}</p>
              )}
            </div>
            <div className="form-group flex-1">
              <label>Days to deliver</label>
              <input type="number" min="3" max="365" step="1" value={timeoutDays} onChange={e=>setTimeoutDays(e.target.value)} required title="Minimum 3 days as per smart contract rules" />
              <p className="form-hint">
                Minimum 3 days, set by the contract so there is always time to raise a dispute.
              </p>
            </div>
          </div>

          <div className="form-group">
            <label>Deal note (optional)</label>
            <input type="text" value={reference} onChange={e=>setReference(e.target.value)} maxLength={REF_MAX_LENGTH} placeholder="e.g. Escrow_Joob_Deal_01" />
            <p className="form-hint">
              Public note visible on the escrow record: keep it professional, no private data.
            </p>
          </div>

          {hasValidAmount && feePct != null && (
            <div className="create-summary-box">
              <div className="create-summary-row">
                <span>Amount to lock</span>
                <strong>{numAmount.toFixed(2)} {tokenSym}</strong>
              </div>
              {feePct > 0 && (
                <div className="create-summary-row">
                  <span>{niche.lexicon.provider} fee ({feePct}%)</span>
                  <strong>-{fmt(feeUnits)} {tokenSym}</strong>
                </div>
              )}
              <div className="create-summary-row is-net">
                <span>{niche.lexicon.provider} receives when you release</span>
                <strong>{fmt(netUnits)} {tokenSym}</strong>
              </div>
              <div className="create-summary-note">
                {feePct === 0
                  ? '0% fee for the client and the provider (demo)'
                  : `0% fee for the client. In case of a dispute, the ${feePct}% fee applies to the share awarded to the provider.`}
              </div>
            </div>
          )}

          {needsTopUp && (
            <div className="create-topup-box" role="status">
              <div className="create-topup-text">
                <strong>Not enough {tokenSym} on BNB Chain.</strong>{' '}
                Your balance is {Number(ethers.formatUnits(walletBalance, balanceDecimals)).toLocaleString('en-US', { maximumFractionDigits: 2 })} {tokenSym} ({missingUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })} {tokenSym} short). Fund your own wallet first, then come straight back here to lock the escrow.
              </div>
              <div className="create-topup-actions">
                {CARD_ONRAMP_ENABLED && (
                  <button
                    type="button"
                    className="btn btn-app-primary create-topup-btn"
                    onClick={() => setTopUpMode('card')}
                    disabled={loading}
                  >
                    Pay by card
                  </button>
                )}
                {TOPUP_ENABLED && (
                  <button
                    type="button"
                    className="btn btn-app-secondary create-topup-btn"
                    onClick={() => setTopUpMode('crypto')}
                    disabled={loading}
                  >
                    Funds on another chain
                  </button>
                )}
              </div>
            </div>
          )}

          {providerLowGas && (
            <label className="create-gas-option">
              <input type="checkbox" checked={sendGas} onChange={(e) => setSendGas(e.target.checked)} />
              <span>
                This {niche.lexicon.provider.toLowerCase()} has no BNB for network fees. Also send them {gasTopup} BNB so they can accept and claim (one extra transaction, optional).
              </span>
            </label>
          )}

          <div className="create-stepper" aria-label="Transaction steps">
            <div className={`create-step ${step1Done ? 'is-done' : step1Active ? 'is-active' : ''}`}>
              <span className="create-step-badge" aria-hidden="true">
                {step1Done ? '✓' : '1'}
              </span>
              <span>
                1. Allow the escrow to use this amount of {tokenSym} (your wallet calls it Approve; no funds move yet)
                {step1Done ? ' (approved)' : ''}
              </span>
            </div>
            <div className={`create-step ${step2Active ? 'is-active' : ''}`}>
              <span className="create-step-badge" aria-hidden="true">2</span>
              <span>2. Lock your funds in escrow</span>
            </div>
          </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-app-secondary" onClick={onClose} disabled={loading}>Cancel</button>
            {!account ? (
              <button
                type="button"
                className="btn btn-app-primary"
                onClick={() => open()}
              >
                Connect wallet to pay
              </button>
            ) : isSelfWallet ? (
              <button
                type="button"
                className="btn btn-app-primary"
                disabled
                title={`The ${niche.lexicon.provider.toLowerCase()} must be a different wallet than yours`}
              >
                Switch wallet to pay
              </button>
            ) : (
              <button type="submit" className="btn btn-app-primary" disabled={loading || !canSubmit}>
                {loading
                  ? (step === 2 ? `1/2 Approving ${tokenSym}...` : '2/2 Locking funds...')
                  : (step1Done ? 'Lock funds in escrow' : `Approve & Lock ${tokenSym}`)}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
