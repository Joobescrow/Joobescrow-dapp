// Suivi du parcours (presale et escrow) dans Vercel Web Analytics, onglet Events.
// Un evenement par etape : on compare les volumes d'une etape a l'autre pour voir ou les visiteurs decrochent.
// Aucune adresse ni montant exact : seulement l'etape, le moyen de paiement et des tranches.
import { track } from '@vercel/analytics';
import { sendStep } from './channel';

export const FUNNEL = {
  PRESALE_VIEW: 'presale_view',
  PRESALE_WALLET: 'presale_wallet_connected',
  PRESALE_BUY_CLICK: 'presale_buy_click',
  PRESALE_QUOTE: 'presale_quote_ready',
  PRESALE_CARD_OPENED: 'presale_card_opened',
  PRESALE_BUY_OK: 'presale_buy_success',
  PRESALE_BUY_FAIL: 'presale_buy_error',
  PRESALE_TIER_PICK: 'presale_tier_pick',
  PRESALE_CALC: 'presale_calculator_used',
  PAYLINK_OPEN: 'paylink_generator_open',
  PAYLINK_COPY: 'paylink_copied',
  PAYLINK_VISIT: 'paylink_visit',
  ESCROW_FORM_OPEN: 'escrow_form_open',
  ESCROW_CREATED: 'escrow_created',
  DEMO_NEXT: 'demo_next_step_click',
};

/** Tranche de montant (pas de montant exact) : "<50", "50-249", "250-999", "1000+". */
export function usdBand(usd) {
  const n = Number(usd);
  if (!Number.isFinite(n) || n <= 0) return 'none';
  if (n < 50) return '<50';
  if (n < 250) return '50-249';
  if (n < 1000) return '250-999';
  return '1000+';
}

// Les effets d'une page tournent avant celui du layout qui charge Vercel Analytics : un evenement envoye
// trop tot (ex. presale_view au chargement) serait perdu. On attend que window.va existe (5 s au plus).
// Chaque etape part aussi au compteur prive par canal (lib/channel.js) : Vercel Hobby n'affiche pas les evenements.
export function funnel(event, props, attempt = 0) {
  if (attempt === 0 && typeof window !== 'undefined') sendStep(event);
  try {
    if (typeof window !== 'undefined' && typeof window.va !== 'function' && attempt < 20) {
      setTimeout(() => funnel(event, props, attempt + 1), 250);
      return;
    }
    track(event, props);
  } catch { /* le suivi ne doit jamais bloquer un parcours */ }
}
