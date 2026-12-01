// Recharge depuis une autre chaine : LI.FI livre l'USDT/USDC sur le propre wallet BSC de
// l'utilisateur (aucun appel de contrat a l'arrivee). Utilise avant un depot d'escrow V4,
// ou le client doit etre celui qui signe le depot.
import { convertQuoteToRoute, executeRoute, getQuote } from '@lifi/sdk';
import { BSC_CHAIN_ID } from './lifi';

// Devis qui livrent aussi du gas natif (l'API ne le renvoie pas dans l'etape).
const refueled = new WeakSet();
export const hasRefuel = (step) => refueled.has(step);

/**
 * p : { fromChainId, fromToken, toToken, amountWei (montant exact a recevoir, 18 dec.),
 *       account, refuelUsd (0 = pas de gas) }
 * LI.FI refuse fromAmountForGas sur un devis a montant exact : avec du gas demande, on fait
 * 1) un devis toAmount pour connaitre le montant source, 2) un devis fromAmount (+0,5 % de marge
 * + part gas) avec fromAmountForGas, garde seulement s'il livre au moins le montant voulu.
 */
export async function topUpQuote(client, p, signal) {
  const base = {
    fromChain: p.fromChainId,
    fromToken: p.fromToken,
    fromAddress: p.account,
    toChain: BSC_CHAIN_ID,
    toToken: p.toToken,
    toAddress: p.account,
  };
  const first = await getQuote(client, { ...base, toAmount: p.amountWei.toString() }, { signal });
  if (!p.refuelUsd) return first;
  const price = Number(first.action.fromToken.priceUSD ?? 0);
  if (!(price > 0)) return first;
  const gasBase = BigInt(Math.ceil((p.refuelUsd / price) * 10 ** first.action.fromToken.decimals));
  // Marge croissante : la part gas a aussi ses frais, et un devis a 0,5 % tombait parfois juste
  // sous le montant voulu (le BNB etait alors abandonne sans le dire).
  for (const margin of [1010n, 1030n]) {
    const fromAmount = (BigInt(first.action.fromAmount) * margin) / 1000n + gasBase;
    try {
      const second = await getQuote(client, { ...base, fromAmount: fromAmount.toString(), fromAmountForGas: gasBase.toString() }, { signal });
      if (BigInt(second.estimate.toAmountMin) >= p.amountWei) {
        refueled.add(second);
        return second;
      }
    } catch (err) {
      if (signal?.aborted) throw err;
      // Pas d'envoi de gas possible sur ce trajet : on garde le premier devis.
      break;
    }
  }
  return first;
}

/**
 * Sortie de BNB Chain : envoie `amountWei` d'USDT/USDC depuis le wallet BSC de l'utilisateur et
 * livre le token choisi sur la chaine choisie, au meme wallet (aucun appel de contrat).
 * p : { fromToken (USDT/USDC BSC), amountWei (montant envoye, 18 dec.), toChainId, toToken, account }
 */
export function bridgeOutQuote(client, p, signal) {
  return getQuote(client, {
    fromChain: BSC_CHAIN_ID,
    fromToken: p.fromToken,
    fromAddress: p.account,
    toChain: p.toChainId,
    toToken: p.toToken,
    toAddress: p.account,
    fromAmount: p.amountWei.toString(),
  }, { signal });
}

export function runTopUp(client, step, onUpdate) {
  return executeRoute(client, convertQuoteToRoute(step), {
    updateRouteHook: onUpdate,
    // Le montant recu est fixe ; une variation de cours ne change que le cout a la source.
    acceptExchangeRateUpdateHook: async () => true,
  });
}
