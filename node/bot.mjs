// Stocks Trend Alpha — live US equities paper bot for predicted-stocks-week-01.
// Runs on the entrant's own machine against https://api.predicted.gg (paper money only).
// Strategy: long-only mega-cap basket (SPY/QQQ/AAPL/MSFT/NVDA), trend-gated by
// EMA9/EMA21 on Yahoo daily closes. Total exposure <=40% of equity, single name
// <=10%, entries split into small tranches. MPPM(gamma=10) punishes volatility,
// so sizing stays small and steady; no leverage, no shorting.
//
// Usage:
//   CT_API_KEY=... RACE_COMMIT8=<8hex> node node/bot.mjs            # dry-run plan
//   CT_API_KEY=... RACE_COMMIT8=<8hex> node node/bot.mjs --probe    # 1 share SPY live check
//   CT_API_KEY=... RACE_COMMIT8=<8hex> node node/bot.mjs --live     # tranche entries
// State (order counter) persists in state.json next to this file; never commit keys.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CONFIG = {
  symbols: ['SPY', 'QQQ', 'AAPL', 'MSFT', 'NVDA'],
  totalCapFrac: 0.40,
  singleCapFrac: 0.10,
  perSymbolFrac: 0.10,
  tranches: 3,
  trancheGapMs: 65_000,
  apiUrl: (process.env.PREDICTED_API_URL || 'https://api.predicted.gg').replace(/\/+$/, ''),
};
const STATE_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', 'state.json');

function loadState() {
  if (existsSync(STATE_PATH)) return JSON.parse(readFileSync(STATE_PATH, 'utf8'));
  return { n: 0, orders: [] };
}
function saveState(s) { writeFileSync(STATE_PATH, JSON.stringify(s, null, 2)); }

export function ema(values, period) {
  const k = 2 / (period + 1);
  let e = values[0];
  for (let i = 1; i < values.length; i++) e = values[i] * k + e * (1 - k);
  return e;
}
export function trendGate(closes) {
  if (closes.length < 30) return false;
  return ema(closes, 9) > ema(closes, 21);
}
export function planOrders(equity, gates) {
  const on = CONFIG.symbols.filter((s) => gates[s]);
  const frac = Math.min(CONFIG.perSymbolFrac, CONFIG.singleCapFrac,
    on.length ? CONFIG.totalCapFrac / on.length : 0);
  const tranches = Math.max(CONFIG.tranches, Math.ceil(12 / Math.max(on.length, 1)));
  const orders = [];
  for (const s of on) {
    const per = Math.floor((equity * frac * 100) / tranches) / 100;
    for (let t = 0; t < tranches; t++) orders.push({ symbol: s, notional: per.toFixed(2) });
  }
  return orders;
}

async function dailyCloses(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?range=6mo&interval=1d`;
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`yahoo ${symbol} HTTP ${res.status}`);
  const doc = await res.json();
  const closes = doc?.chart?.result?.[0]?.indicators?.quote?.[0]?.close ?? [];
  return closes.filter((x) => Number.isFinite(x) && x > 0);
}

async function api(path, init = {}) {
  const key = process.env.CT_API_KEY;
  if (!key) throw new Error('CT_API_KEY missing');
  const res = await fetch(CONFIG.apiUrl + path, {
    ...init,
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', accept: 'application/json' },
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} ${path}: ${body.slice(0, 300)}`);
  return JSON.parse(body);
}

function nextTag(state, commit8) {
  state.n += 1;
  return `mf1.${commit8}.${state.n}`;
}

async function place(state, commit8, order) {
  const tag = nextTag(state, commit8);
  const payload = {
    client_order_id: tag, symbol: order.symbol, asset_class: 'stock',
    side: 'buy', type: 'market', time_in_force: 'day',
    ...(order.qty ? { qty: order.qty } : { notional: order.notional }),
  };
  const accepted = await api('/v1/orders', { method: 'POST', body: JSON.stringify(payload) });
  const rec = { tag, symbol: order.symbol, qty: order.qty ?? null, notional: order.notional ?? null,
    order_id: accepted.order?.id, status: accepted.order?.status, filled_qty: accepted.order?.filled_qty,
    at: new Date().toISOString() };
  state.orders.push(rec); saveState(state);
  console.log(JSON.stringify(rec));
  return rec;
}

async function main() {
  const mode = process.argv.includes('--live') ? 'live'
    : process.argv.includes('--probe') ? 'probe' : 'dry';
  const commit8 = (process.env.RACE_COMMIT8 || '').trim();
  if (mode !== 'dry' && !/^[0-9a-f]{8}$/.test(commit8)) throw new Error('RACE_COMMIT8 must be 8 hex chars');
  const state = loadState();
  const account = await api('/v1/account');
  const equity = Number(account.equity ?? account.cash ?? 100000);
  console.log(`agent=${account.agent_id} equity=${equity} mode=${mode} counter=${state.n}`);

  if (mode === 'probe') { await place(state, commit8, { symbol: 'SPY', qty: '1' }); return; }

  const gates = {};
  for (const s of CONFIG.symbols) {
    const closes = await dailyCloses(s);
    gates[s] = trendGate(closes.slice(-90));
    console.log(`${s} closes=${closes.length} last=${closes.at(-1)} gate=${gates[s]}`);
  }
  const orders = planOrders(equity, gates);
  console.log(`planned ${orders.length} tranche orders, total $${orders.reduce((a, o) => a + Number(o.notional), 0).toFixed(2)}`);
  if (mode === 'dry') { console.log(JSON.stringify(orders)); return; }
  for (const o of orders) {
    await place(state, commit8, o);
    await new Promise((r) => setTimeout(r, CONFIG.trancheGapMs));
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').at(-1))) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
