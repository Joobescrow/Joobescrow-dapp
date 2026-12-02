// Lecture groupee des fonds a retirer (withdrawable) sur tous les contrats escrow de la config,
// avec cache court et invalidation immediate apres un retrait reussi.
import { ethers } from 'ethers';
import { ESCROW_ABI, TOKEN_ADDRESSES } from '../config/contract';
import {
  ALL_ESCROW_CONTRACTS,
  MULTICALL3_ADDRESS,
  WITHDRAW_CACHE_TTL_MS,
} from '../config/withdrawable';

const ESCROW_IFACE = new ethers.Interface([
  'function withdrawable(address user, address token) view returns (uint256)',
]);
const MULTICALL3_IFACE = new ethers.Interface([
  'function aggregate3((address target, bool allowFailure, bytes callData)[] calls) view returns ((bool success, bytes returnData)[])',
]);

export const WITHDRAWABLE_UPDATED_EVENT = 'joob-withdrawable-updated';

const cache = new Map(); // addrLower -> { ts, data }
const inflight = new Map(); // addrLower -> Promise

export function formatWithdrawableAmount(wei) {
  if (typeof wei !== 'bigint') {
    const n = Number(wei);
    if (!Number.isFinite(n)) return '0';
    return n.toLocaleString('en-US', { maximumFractionDigits: 4 });
  }
  const n = Number(ethers.formatUnits(wei, 18));
  return n.toLocaleString('en-US', { maximumFractionDigits: 4 });
}

export function formatWithdrawableSummary(totalsBySym) {
  return Object.entries(totalsBySym)
    .filter(([, wei]) => wei > 0n)
    .map(([sym, wei]) => `${formatWithdrawableAmount(wei)} ${sym}`)
    .join(', ');
}

export function invalidateWithdrawableCache(address) {
  if (address) {
    const key = address.toLowerCase();
    cache.delete(key);
    inflight.delete(key);
  } else {
    cache.clear();
    inflight.clear();
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WITHDRAWABLE_UPDATED_EVENT, { detail: { address: address || null } }));
  }
}

async function fetchGrouped(provider, checksumAddr) {
  const tokenEntries = Object.entries(TOKEN_ADDRESSES);
  const queries = [];
  for (const contract of ALL_ESCROW_CONTRACTS) {
    for (const [sym, tokenAddr] of tokenEntries) {
      queries.push({ contract, sym, tokenAddr });
    }
  }

  let amounts = null;
  // Lecture groupee via Multicall3 (1 appel RPC). Repli sur lectures paralleles si indisponible.
  try {
    const calls = queries.map((q) => ({
      target: q.contract,
      allowFailure: true,
      callData: ESCROW_IFACE.encodeFunctionData('withdrawable', [checksumAddr, q.tokenAddr]),
    }));
    const data = MULTICALL3_IFACE.encodeFunctionData('aggregate3', [calls]);
    const raw = await provider.call({ to: MULTICALL3_ADDRESS, data });
    const [results] = MULTICALL3_IFACE.decodeFunctionResult('aggregate3', raw);
    amounts = results.map((r) => {
      if (!r.success || !r.returnData || r.returnData === '0x') return 0n;
      try {
        return ESCROW_IFACE.decodeFunctionResult('withdrawable', r.returnData)[0];
      } catch {
        return 0n;
      }
    });
  } catch {
    amounts = await Promise.all(
      queries.map(async (q) => {
        try {
          const c = new ethers.Contract(q.contract, ESCROW_IFACE, provider);
          return await c.withdrawable(checksumAddr, q.tokenAddr);
        } catch {
          return 0n;
        }
      })
    );
  }

  const items = [];
  const totalsBySym = {};
  for (const [sym] of tokenEntries) totalsBySym[sym] = 0n;

  queries.forEach((q, i) => {
    const amountWei = amounts[i] || 0n;
    if (amountWei > 0n) {
      totalsBySym[q.sym] = (totalsBySym[q.sym] || 0n) + amountWei;
      items.push({
        key: `${q.contract.toLowerCase()}|${q.sym}`,
        contract: q.contract,
        sym: q.sym,
        tokenAddr: q.tokenAddr,
        amountWei,
        amount: ethers.formatUnits(amountWei, 18),
      });
    }
  });

  return {
    items,
    totalsBySym,
    hasAny: items.length > 0,
  };
}

/**
 * Lit les soldes retirables d'une adresse sur tous les contrats escrow de la config.
 * Cache court de WITHDRAW_CACHE_TTL_MS ; force=true relit immediatement sur la chaine.
 */
export async function readWithdrawable(provider, address, { force = false } = {}) {
  if (!provider || !address || !ethers.isAddress(address)) {
    return { items: [], totalsBySym: {}, hasAny: false };
  }
  const checksumAddr = ethers.getAddress(address);
  const key = checksumAddr.toLowerCase();

  if (!force) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.ts < WITHDRAW_CACHE_TTL_MS) {
      return hit.data;
    }
    const pending = inflight.get(key);
    if (pending) return pending;
  }

  const promise = fetchGrouped(provider, checksumAddr)
    .then((data) => {
      cache.set(key, { ts: Date.now(), data });
      return data;
    })
    .finally(() => {
      if (inflight.get(key) === promise) inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}

/**
 * Retire le solde disponible d'un contrat/token (meme logique que handleClaim sur la page de depot).
 * Invalide le cache immediatement apres confirmation de la transaction.
 */
export async function executeWithdraw({ signer, ensureCorrectChain, contractAddr, sym, account }) {
  if (!signer) throw new Error('Connect your wallet first.');
  await ensureCorrectChain();
  const contract = new ethers.Contract(contractAddr, ESCROW_ABI, signer);
  const tx = await contract.withdraw(TOKEN_ADDRESSES[sym]);
  await tx.wait();
  invalidateWithdrawableCache(account);
  return tx;
}
