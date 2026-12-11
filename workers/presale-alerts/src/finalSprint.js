// Ligne « Final Sprint Bonus » des alertes d'achat (remplace le classement Top Buyers depuis le 11/12/2026).
// Variable (wrangler.toml) : FINAL_SPRINT, copie de PROMO dans frontend/src/config/promo.js
//   { start, end (ISO UTC), minUsd, tiers: [{ until (ISO UTC), bonusBps }] }.
// Palier lu a l'heure de l'alerte (l'achat a moins d'une minute) ; la liste officielle est calculee
// on-chain au TGE par contracts-token/scripts/final-sprint.js.
const DECIMALS = 18n;

const when = (ms) => {
  const d = new Date(ms);
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}, ${d.toISOString().slice(11, 16)} UTC`;
};

export function sprintLine(env, paidWei, nowMs) {
  if (!env.FINAL_SPRINT) return null;
  let c;
  try { c = JSON.parse(env.FINAL_SPRINT); } catch { return null; }
  if (nowMs < Date.parse(c.start) || nowMs >= Date.parse(c.end)) return null;
  const tiers = c.tiers.map((t) => ({ until: Date.parse(t.until), pct: t.bonusBps / 100 })).sort((a, b) => a.until - b.until);
  const i = tiers.findIndex((t) => nowMs < t.until);
  if (i < 0) return null;
  const { pct, until } = tiers[i];
  const next = tiers[i + 1];
  const after = next ? `Drops to +${next.pct}% on ${when(until)}.` : `Ends ${when(until)}.`;
  const eligible = paidWei >= BigInt(c.minUsd) * 10n ** DECIMALS;
  return eligible
    ? `🎁 Final Sprint Bonus: +${pct}% extra JOOB on this purchase (vested). ${after}`
    : `🎁 Final Sprint Bonus: buy ${c.minUsd} USDT or more to get +${pct}% extra JOOB. ${after}`;
}
