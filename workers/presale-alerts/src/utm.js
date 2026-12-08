import { DurableObject } from 'cloudflare:workers';

// Compteur des visites par canal (UTM) pour joobescrow.com et pershare.org.
// Le site envoie au plus une visite par onglet et par combinaison source/campagne :
//   POST /utm  {"site":"joob"|"pershare","src":"x","camp":"topbuyers","page":"/presale"}
// Stocke seulement des compteurs par jour (UTC), site, source, campagne et page :
// ni adresse IP, ni wallet, ni identifiant de visiteur.
// Etapes du parcours (lib/funnel.js du site), rattachees au dernier canal d'arrivee du visiteur
// (garde 30 jours dans son navigateur, sinon "direct"), une fois par onglet et par etape :
//   POST /utm/step {"step":"presale_buy_success","src":"x","camp":"topbuyers"}
// Rapport prive : GET /utm/report?key=<secret UTM_REPORT_KEY>&days=30[&format=json]

const SITES = { 'https://www.joobescrow.com': 'joob', 'https://joobescrow.com': 'joob', 'https://www.pershare.org': 'pershare', 'https://pershare.org': 'pershare' };
const SLUG = /^[a-z0-9][a-z0-9_.-]{0,39}$/;
const clean = (v, fallback) => {
  const s = String(v ?? '').trim().toLowerCase();
  return SLUG.test(s) ? s : fallback;
};
const cleanPage = (v) => {
  const s = String(v ?? '/').split('?')[0].split('#')[0].toLowerCase().replace(/\/+$/, '') || '/';
  return /^\/[a-z0-9/_.-]{0,60}$/.test(s) ? s : '/other';
};

export class UtmCounter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS hits (
      day TEXT NOT NULL, site TEXT NOT NULL, src TEXT NOT NULL, camp TEXT NOT NULL, page TEXT NOT NULL,
      n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, site, src, camp, page))`);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS steps (
      day TEXT NOT NULL, site TEXT NOT NULL, src TEXT NOT NULL, camp TEXT NOT NULL, step TEXT NOT NULL,
      n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, site, src, camp, step))`);
  }

  async addStep({ site, src, camp, step }) {
    const day = new Date().toISOString().slice(0, 10);
    this.ctx.storage.sql.exec(
      'INSERT INTO steps (day, site, src, camp, step, n) VALUES (?, ?, ?, ?, ?, 1) ON CONFLICT (day, site, src, camp, step) DO UPDATE SET n = n + 1',
      day, site, src, camp, step,
    );
  }

  async add({ site, src, camp, page }) {
    const day = new Date().toISOString().slice(0, 10);
    this.ctx.storage.sql.exec(
      'INSERT INTO hits (day, site, src, camp, page, n) VALUES (?, ?, ?, ?, ?, 1) ON CONFLICT (day, site, src, camp, page) DO UPDATE SET n = n + 1',
      day, site, src, camp, page,
    );
  }

  async report(days) {
    const from = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
    const q = (sql) => this.ctx.storage.sql.exec(sql, from).toArray();
    return {
      from,
      bySource: q('SELECT site, src, SUM(n) AS n FROM hits WHERE day >= ? GROUP BY site, src ORDER BY n DESC'),
      byCampaign: q('SELECT site, src, camp, SUM(n) AS n FROM hits WHERE day >= ? GROUP BY site, src, camp ORDER BY n DESC LIMIT 200'),
      byPage: q('SELECT site, page, SUM(n) AS n FROM hits WHERE day >= ? GROUP BY site, page ORDER BY n DESC LIMIT 100'),
      byDay: q('SELECT day, site, src, SUM(n) AS n FROM hits WHERE day >= ? GROUP BY day, site, src ORDER BY day DESC, n DESC'),
      steps: q('SELECT site, src, camp, step, SUM(n) AS n FROM steps WHERE day >= ? GROUP BY site, src, camp, step'),
    };
  }
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const table = (title, rows, cols) => `<h2>${title}</h2><table><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr>${
  rows.length ? rows.map((r) => `<tr>${cols.map((c) => `<td>${esc(r[c])}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length}">Aucune visite</td></tr>`}</table>`;

// Ordre d'affichage des etapes (lib/funnel.js) ; les etapes inconnues suivent.
const STEP_ORDER = ['presale_view', 'presale_wallet_connected', 'presale_tier_pick', 'presale_calculator_used', 'presale_buy_click',
  'presale_quote_ready', 'presale_card_opened', 'presale_buy_success', 'presale_buy_error', 'paylink_visit', 'paylink_generator_open',
  'paylink_copied', 'escrow_form_open', 'escrow_created', 'escrow_completed', 'demo_next_step_click'];
const SHORT = { presale_view: 'vue', presale_wallet_connected: 'wallet', presale_tier_pick: 'palier', presale_calculator_used: 'calcul',
  presale_buy_click: 'clic achat', presale_quote_ready: 'devis', presale_card_opened: 'carte', presale_buy_success: 'ACHAT OK',
  presale_buy_error: 'achat KO', paylink_visit: 'lien pay', paylink_generator_open: 'gen. lien', paylink_copied: 'lien copie',
  escrow_form_open: 'form escrow', escrow_created: 'ESCROW', escrow_completed: 'escrow fini', demo_next_step_click: 'demo suite' };

function stepsTable(rows) {
  if (!rows.length) return '<h2>Parcours par canal</h2><p>Aucune étape enregistrée.</p>';
  const present = [...new Set(rows.map((r) => r.step))];
  const cols = [...STEP_ORDER.filter((s) => present.includes(s)), ...present.filter((s) => !STEP_ORDER.includes(s)).sort()];
  const chans = new Map();
  for (const r of rows) {
    const k = `${r.site}|${r.src}|${r.camp}`;
    if (!chans.has(k)) chans.set(k, { site: r.site, src: r.src, camp: r.camp, total: 0 });
    const c = chans.get(k); c[r.step] = r.n; c.total += r.n;
  }
  const list = [...chans.values()].sort((a, b) => (b.presale_view ?? 0) - (a.presale_view ?? 0) || b.total - a.total);
  return `<h2>Parcours par canal (onglets ayant atteint chaque étape)</h2><div style="overflow-x:auto"><table><tr><th>site</th><th>src</th><th>camp</th>${
    cols.map((c) => `<th>${esc(SHORT[c] || c)}</th>`).join('')}</tr>${
    list.map((c) => `<tr><td>${esc(c.site)}</td><td>${esc(c.src)}</td><td>${esc(c.camp)}</td>${cols.map((s) => `<td>${c[s] ?? ''}</td>`).join('')}</tr>`).join('')}</table></div>`;
}

function reportHtml(r, days) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Visites par canal</title>
<style>body{font-family:system-ui,sans-serif;background:#0b0f0c;color:#e5e7eb;max-width:900px;margin:24px auto;padding:0 16px}
h1{color:#22C55E;font-size:20px}h2{color:#A3E635;font-size:16px;margin-top:28px}table{border-collapse:collapse;width:100%;font-size:14px}
th,td{border-bottom:1px solid #1f2937;padding:6px 8px;text-align:left}th{color:#9ca3af;font-weight:600}td:last-child,th:last-child{text-align:right}
a{color:#A3E635}</style></head><body>
<h1>Visites par canal, ${days} derniers jours (depuis le ${r.from}, UTC)</h1>
<p>Une visite = un onglet arrivé par un lien avec utm_source (les visites sans UTM ne sont pas comptées ici, voir Vercel Analytics). <a href="?key=${'${key}'}&days=7">7 j</a> · <a href="?key=${'${key}'}&days=30">30 j</a> · <a href="?key=${'${key}'}&days=90">90 j</a></p>
${stepsTable(r.steps)}
${table('Par source', r.bySource, ['site', 'src', 'n'])}
${table('Par campagne', r.byCampaign, ['site', 'src', 'camp', 'n'])}
${table('Par page d\'arrivée', r.byPage, ['site', 'page', 'n'])}
${table('Par jour', r.byDay, ['day', 'site', 'src', 'n'])}
</body></html>`;
}

function sameKey(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// Renvoie une Response si la requete concerne /utm, sinon null.
export async function handleUtm(request, env, url) {
  if (url.pathname === '/utm') {
    const origin = request.headers.get('Origin');
    const site = SITES[origin];
    const headers = { 'access-control-allow-origin': site ? origin : 'https://www.joobescrow.com', 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', vary: 'Origin' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST' || !site) return new Response(null, { status: 204, headers });
    let body = {};
    try { body = JSON.parse((await request.text()).slice(0, 1000)); } catch { /* corps invalide : visite comptee en direct */ }
    await env.UTM.get(env.UTM.idFromName('main')).add({ site, src: clean(body.src, 'direct'), camp: clean(body.camp, '-'), page: cleanPage(body.page) });
    return new Response(null, { status: 204, headers });
  }
  if (url.pathname === '/utm/step') {
    const origin = request.headers.get('Origin');
    const site = SITES[origin];
    const headers = { 'access-control-allow-origin': site ? origin : 'https://www.joobescrow.com', 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', vary: 'Origin' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST' || !site) return new Response(null, { status: 204, headers });
    let body = {};
    try { body = JSON.parse((await request.text()).slice(0, 1000)); } catch { /* corps invalide : ignore */ }
    const step = clean(body.step, '');
    if (step) await env.UTM.get(env.UTM.idFromName('main')).addStep({ site, src: clean(body.src, 'direct'), camp: clean(body.camp, '-'), step });
    return new Response(null, { status: 204, headers });
  }
  if (url.pathname === '/utm/report' && request.method === 'GET') {
    const key = url.searchParams.get('key') || '';
    if (!sameKey(key, env.UTM_REPORT_KEY)) return new Response('Not found', { status: 404 });
    const days = Math.min(Math.max(parseInt(url.searchParams.get('days') || '30', 10) || 30, 1), 365);
    const r = await env.UTM.get(env.UTM.idFromName('main')).report(days);
    if (url.searchParams.get('format') === 'json') return Response.json(r, { headers: { 'cache-control': 'no-store' } });
    return new Response(reportHtml(r, days).replaceAll('${key}', encodeURIComponent(key)), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  }
  return null;
}
