// 使ったトークンを Claude Code の記録から数え、「換算トークン」（Sonnet の入力1つ分 = 1）で出す。
// 使い方: node <この場所>/usage.mjs [--since 2026-01-31T09:00:00Z] [--session <ID>]...
//   --since   この時刻より後だけ数える（作業を始めた時刻。UTC の Z か +09:00 を付ける）
//   --session 数えるセッション。省くと今のセッション。続きを別のセッションでした場合は、その数だけ並べる
// 記録を読むだけで、何も書かない。どこにも送らない。
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';

// 100万トークンあたりの料金（ドル）。https://platform.claude.com/docs/en/about-claude/pricing（2026-12-26 に確認）
// [モデル名の形, 入力, 読み直しの倍率]。書き込みは入力の 1.25 倍（5分）と 2 倍（1時間）、出力は 5 倍で、どのモデルも同じ。
const PRICES = [
  [/fable-5-2/, 8, 0.025],
  [/fable-5-1/, 10, 0.025],
  [/fable/, 10, 0.1],
  [/opus-5-[56]/, 4, 0.05],
  [/opus-(5|4-[5-8])/, 5, 0.1],
  [/sonnet-5-[56]/, 2, 0.05],
  [/sonnet-5/, 2, 0.1],
  [/sonnet/, 3, 0.1],
  [/haiku-5-5/, 0.1, 0.1], // 入力が10万を超える回は5倍（下の weigh）
  [/haiku/, 1, 0.1],
];
const UNKNOWN = [null, 10, 0.1]; // 表にないモデルは高めに数え、最後に知らせる
const SONNET_INPUT = 2;

function fail(message) {
  console.error(message);
  process.exit(1);
}

const sessions = [];
let since = null;
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  const value = args[i + 1];
  if (args[i] === '--session' && value) sessions.push(value);
  else if (args[i] === '--since' && value) {
    if (!/(Z|[+-]\d{2}:\d{2})$/.test(value) || Number.isNaN(Date.parse(value))) fail('--since は 2026-01-31T09:00:00Z の形で書く');
    since = Date.parse(value);
  } else fail(`分からない指定: ${args[i]}`);
}
if (sessions.length === 0) {
  if (!process.env.CLAUDE_CODE_SESSION_ID) fail('今のセッションが分からない。--session <ID> を付ける');
  sessions.push(process.env.CLAUDE_CODE_SESSION_ID);
}

const root = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects');
const projects = existsSync(root) ? readdirSync(root).map((name) => join(root, name)) : [];

function jsonlUnder(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && e.name.endsWith('.jsonl'))
    .map((e) => join(e.parentPath ?? e.path, e.name));
}

function roleOf(file) {
  const meta = file.replace(/\.jsonl$/, '.meta.json');
  if (!existsSync(meta)) return basename(file, '.jsonl');
  try {
    const { agentType, description } = JSON.parse(readFileSync(meta, 'utf8'));
    return [agentType, description].filter(Boolean).join(': ') || basename(file, '.jsonl');
  } catch {
    return basename(file, '.jsonl');
  }
}

const files = [];
for (const id of sessions) {
  const found = projects.filter((dir) => existsSync(join(dir, `${id}.jsonl`)));
  if (found.length === 0) fail(`記録が見つからない: ${id}（${root} の中）`);
  for (const dir of found) {
    files.push({ role: '親', file: join(dir, `${id}.jsonl`) });
    for (const file of jsonlUnder(join(dir, id, 'subagents'))) files.push({ role: roleOf(file), file });
  }
}

const unknown = new Set();
let broken = 0;

function weigh(model, u) {
  const row = PRICES.find(([pattern]) => pattern.test(model));
  if (!row) unknown.add(model);
  let [, price, readRate] = row ?? UNKNOWN;
  if (/haiku-5-5/.test(model) && u.input + u.write5m + u.write1h + u.read > 100_000) price *= 5;
  if (u.fast) price *= 2;
  return ((u.input + u.write5m * 1.25 + u.write1h * 2 + u.read * readRate + u.output * 5) * price) / SONNET_INPUT;
}

// 1つの返事は何行にも分かれ、同じ使用量が繰り返し書かれる。返事の番号ごとに1回だけ数える。
const seen = new Map();
for (const { role, file } of files) {
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      broken += 1;
      continue;
    }
    const usage = row.message?.usage;
    if (row.type !== 'assistant' || !usage || row.message.model === '<synthetic>') continue;
    if (since !== null && !(Date.parse(row.timestamp) >= since)) continue;
    const write = usage.cache_creation_input_tokens ?? 0;
    const write1h = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
    const key = row.message.id ?? row.uuid;
    const before = seen.get(key);
    seen.set(key, {
      role: before?.role ?? role,
      model: row.message.model ?? '不明',
      input: usage.input_tokens ?? 0,
      write1h,
      write5m: Math.max(0, write - write1h),
      read: usage.cache_read_input_tokens ?? 0,
      output: Math.max(before?.output ?? 0, usage.output_tokens ?? 0),
      fast: usage.speed === 'fast',
    });
  }
}

const rows = new Map();
for (const u of seen.values()) {
  const key = `${u.role}\t${u.model}`;
  const sum = rows.get(key) ?? { calls: 0, write: 0, read: 0, output: 0, weighed: 0 };
  sum.calls += 1;
  sum.write += u.input + u.write5m + u.write1h;
  sum.read += u.read;
  sum.output += u.output;
  sum.weighed += weigh(u.model, u);
  rows.set(key, sum);
}

const man = (n) => `${(n / 10_000).toFixed(1)}万`;
console.log('| 役 | モデル | 返事の数 | 入力と書き込み | 読み直し | 出力 | 換算 |');
console.log('|---|---|---|---|---|---|---|');
let parent = 0;
let helpers = 0;
for (const [key, s] of rows) {
  const [role, model] = key.split('\t');
  if (role === '親') parent += s.weighed;
  else helpers += s.weighed;
  console.log(`| ${role.replaceAll('|', '／')} | ${model} | ${s.calls} | ${man(s.write)} | ${man(s.read)} | ${man(s.output)} | ${man(s.weighed)} |`);
}
console.log(`\n換算の合計: ${man(parent + helpers)}（親 ${man(parent)}、サブエージェント ${man(helpers)}）`);
if (rows.size === 0) console.log('注意: 数える記録が0件。--since の時刻と --session を確かめる');
if (unknown.size > 0) console.log(`注意: 料金表にないモデルは高めに数えた: ${[...unknown].join(', ')}`);
if (broken > 0) console.log(`注意: 読めない行が ${broken} 行あり、数えていない（書き込み中の行のことがある）`);
