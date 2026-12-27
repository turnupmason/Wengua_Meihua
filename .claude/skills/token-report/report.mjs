#!/usr/bin/env node
// 用量体检：读本机 Codex（~/.codex）与 Claude Code（~/.claude）的会话记录，只在本地算，不上传。
// 用法：node report.mjs [--days 30] [--top 10] [--codex 目录] [--claude 目录]
import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

const walk = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.jsonl') ? [join(dir, e.name)] : []) : []);
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x.text ?? '').join(' ') : '');
const COLD = 50_000; // 一次重写超过这么多旧上下文，才算「冷启动」

/** 一个会话文件 → 逐次请求、工具调用、用户的话。 */
export async function readSession(file, since = 0) {
  const s = { file, name: basename(file, '.jsonl'), calls: [], tools: [], prompts: [], model: '' };
  const byId = new Map(); // Claude 一次回复分多行写，用量相同，只算一次
  let codexTotal = -1;
  for await (const line of createInterface({ input: createReadStream(file), crlfDelay: Infinity })) {
    let d;
    try { d = JSON.parse(line); } catch { continue; } // 正在写的文件末行可能不完整
    const at = Date.parse(d.timestamp ?? '') || 0;
    if (at && at < since) continue;
    const p = d.payload;
    if (p) { // Codex
      if (d.type === 'session_meta' && p.cwd) s.cwd = p.cwd;
      if (d.type === 'turn_context') s.model = p.model ?? s.model;
      if (p.type === 'token_count' && p.info?.last_token_usage) {
        const u = p.info.last_token_usage, total = p.info.total_token_usage?.total_tokens;
        if (total === codexTotal) continue; // 同一用量会重复上报
        codexTotal = total;
        const read = u.cached_input_tokens ?? 0;
        s.calls.push({ at, read, fresh: Math.max(0, u.input_tokens - read), out: u.output_tokens });
      } else if (d.type === 'response_item' && (p.type === 'function_call' || p.type === 'custom_tool_call')) {
        s.tools.push({ name: p.name, input: String(p.arguments ?? p.input ?? '') });
      } else if (d.type === 'event_msg' && p.type === 'user_message') s.prompts.push(p.message ?? '');
      continue;
    }
    const m = d.message; // Claude Code
    if (d.cwd) s.cwd = d.cwd;
    if (d.type === 'assistant' && m) {
      if (m.usage) {
        const u = m.usage;
        if (!byId.has(m.id)) { byId.set(m.id, { at }); s.calls.push(byId.get(m.id)); }
        Object.assign(byId.get(m.id), { read: u.cache_read_input_tokens ?? 0, fresh: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), out: u.output_tokens ?? 0 });
        s.model = m.model ?? s.model;
      }
      for (const b of Array.isArray(m.content) ? m.content : []) if (b.type === 'tool_use') s.tools.push({ name: b.name, input: JSON.stringify(b.input) });
    } else if (d.type === 'user' && m && !d.isMeta && !d.isSidechain) {
      const t = textOf(m.content).trim();
      if (t && !t.startsWith('<')) s.prompts.push(t);
    }
  }
  return s;
}

const repeats = (items, min) => {
  const n = new Map();
  for (const k of items) n.set(k, (n.get(k) ?? 0) + 1);
  return [...n].filter(([, c]) => c >= min).sort((a, b) => b[1] - a[1]);
};

export function analyse(sessions) {
  const sum = (a, k) => a.reduce((t, x) => t + x[k], 0);
  const rows = sessions.filter((s) => s.calls.length).map((s) => {
    const cold = s.calls.filter((c, i) => i && c.fresh > COLD && c.at - s.calls[i - 1].at > 5 * 60e3);
    return {
      name: s.name, cwd: s.cwd ?? '', model: s.model, calls: s.calls.length,
      read: sum(s.calls, 'read'), fresh: sum(s.calls, 'fresh'), out: sum(s.calls, 'out'),
      start: s.calls[0].read + s.calls[0].fresh, peak: Math.max(...s.calls.map((c) => c.read + c.fresh)),
      cold: cold.length, coldTokens: sum(cold, 'fresh'),
    };
  }).sort((a, b) => b.read + b.fresh - a.read - a.fresh);
  return {
    rows,
    total: { read: sum(rows, 'read'), fresh: sum(rows, 'fresh'), out: sum(rows, 'out'), coldTokens: sum(rows, 'coldTokens'), cold: sum(rows, 'cold') },
    // 同一窗口里一字不差重跑三次以上
    tools: sessions.flatMap((s) => repeats(s.tools.map((t) => `${t.name} ${t.input}`), 3)).sort((a, b) => b[1] - a[1]),
    // 不同窗口里开头相同的话：该写成 Skill
    prompts: repeats(sessions.flatMap((s) => [...new Set(s.prompts.map((p) => p.replace(/\s+/g, ' ').slice(0, 40)))]), 3),
  };
}

const w = (n) => (n >= 1e8 ? `${(n / 1e8).toFixed(2)} 亿` : n >= 1e4 ? `${(n / 1e4).toFixed(1)} 万` : String(n));
export function render({ rows, total, tools, prompts }, top = 10) {
  if (!rows.length) return '没有读到会话记录。Codex 在 ~/.codex/sessions，Claude Code 在 ~/.claude/projects；放在别处请用 --codex 或 --claude 指明。';
  const cell = (t) => t.replace(/\s+/g, ' ').replaceAll('|', '\\|').slice(0, 100);
  return [
    '# 用量体检', '',
    `共 ${rows.length} 个会话。写出新内容 ${w(total.out)}；重读旧上下文 ${w(total.read)}；新读入或重建 ${w(total.fresh)}。`,
    `每写 1 个词元，平均要读 ${Math.round((total.read + total.fresh) / Math.max(1, total.out))} 个。隔了 5 分钟以上再开口、整段重建上下文 ${total.cold} 次，共 ${w(total.coldTokens)}。`, '',
    '## 最耗的会话', '', '| 会话 | 请求 | 开局就占 | 最高 | 重读 | 新读入 | 写出 | 冷启动 |', '|---|--:|--:|--:|--:|--:|--:|--:|',
    ...rows.slice(0, top).map((r) => `| ${r.name.slice(0, 40)}<br>${cell(basename(r.cwd.replaceAll('\\', '/')))} ${r.model} | ${r.calls} | ${w(r.start)} | ${w(r.peak)} | ${w(r.read)} | ${w(r.fresh)} | ${w(r.out)} | ${r.cold} |`), '',
    '## 同一窗口里重复跑的操作', '', ...(tools.length ? tools.slice(0, top).map(([k, n]) => `- ${n} 次：\`${cell(k).replaceAll('`', "'")}\``) : ['没有重复三次以上的。']), '',
    '## 在多个窗口反复说的话（可做成 Skill）', '', ...(prompts.length ? prompts.slice(0, top).map(([k, n]) => `- ${n} 个窗口：${cell(k)}`) : ['没有重复三次以上的。']),
  ].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
  const days = Number(arg('days', 30));
  if (!(days > 0)) { console.error('--days 要填大于 0 的数'); process.exit(1); }
  const since = Date.now() - days * 864e5;
  const codex = arg('codex', process.env.CODEX_HOME ?? join(homedir(), '.codex'));
  const files = [join(codex, 'sessions'), join(codex, 'archived_sessions'), join(arg('claude', join(homedir(), '.claude')), 'projects')]
    .flatMap(walk).filter((f) => statSync(f).mtimeMs >= since);
  const sessions = [];
  for (const f of files) sessions.push(await readSession(f, since)); // 逐个读，几百个大文件也不撑爆内存
  console.log(render(analyse(sessions), Number(arg('top', 10))));
}
