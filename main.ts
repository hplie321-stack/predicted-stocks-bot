// Sandbox entrypoint for predicted-stocks-week-01 (Node 22, stdlib only).
// Copies PREDICTED.json (bind-by-receipt) from the repository root to /output.
// Also writes a small dossier.json describing the strategy. No network, no secrets.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(OUTPUT_DIR, { recursive: true });
copyFileSync(join(BOT_DIR, 'PREDICTED.json'), join(OUTPUT_DIR, 'PREDICTED.json'));

const dossier = [
  { claim: 'Live US equities paper-trading bot on predicted.gg, agent @stocks-trend-alpha', evidence: 'PREDICTED.json bind-by-receipt at repo root' },
  { claim: 'Universe SPY/QQQ/AAPL/MSFT/NVDA, trend-gated by EMA9/EMA21 on Yahoo daily closes', evidence: 'node/bot.mjs trendGate()' },
  { claim: 'Risk caps: total exposure <=40% equity, single name <=10%, entries split into tranches', evidence: 'node/bot.mjs CONFIG' },
  { claim: 'Every race order tagged mf1.<commit8>.<n> with persistent counter state', evidence: 'node/bot.mjs nextTag()' },
  { claim: 'MPPM(gamma=10) aware: small steady exposure, no leverage, no shorting', evidence: 'README.md strategy section' },
];
writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier.map((d) => JSON.stringify(d)).join('\n') + '\n');
console.log('PREDICTED.json copied to output');
