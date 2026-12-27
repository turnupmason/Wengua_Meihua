import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { analyse, readSession, render } from '../.claude/skills/token-report/report.mjs';

test('用量体检：Codex 与 Claude 记录各按自己的格式去重、计冷启动与重复操作', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'tok-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const put = (n, rows) => { const f = join(dir, n); writeFileSync(f, rows.map((r) => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n')); return f; };
  const count = (ts, total, input, cached, out) => ({ timestamp: ts, type: 'event_msg', payload: { type: 'token_count', info: { total_token_usage: { total_tokens: total }, last_token_usage: { input_tokens: input, cached_input_tokens: cached, output_tokens: out } } } });
  const run = { timestamp: '2026-12-01T00:00:01Z', type: 'response_item', payload: { type: 'function_call', name: 'shell', arguments: '{"cmd":"npm test"}' } };
  const codex = await readSession(put('rollout.jsonl', [
    { timestamp: '2026-12-01T00:00:00Z', type: 'turn_context', payload: { model: 'gpt' } },
    { timestamp: '2026-12-01T00:00:00Z', type: 'event_msg', payload: { type: 'user_message', message: '接手 先读规程' } },
    count('2026-12-01T00:00:02Z', 110, 100, 40, 10), count('2026-12-01T00:00:03Z', 110, 100, 40, 10), // 重复上报
    run, run, run,
    count('2026-12-01T02:00:00Z', 90130, 90000, 0, 20), // 两小时后整段重建
    '{"timestamp":"2026-12-01T02', // 没写完的末行
  ]));
  assert.deepEqual(codex.calls.map(({ read, fresh, out }) => [read, fresh, out]), [[40, 60, 10], [0, 90000, 20]]);
  const reply = (out, block) => ({ timestamp: '2026-12-01T00:00:00Z', type: 'assistant', message: { id: 'm1', model: 'c', usage: { input_tokens: 1, cache_creation_input_tokens: 9, cache_read_input_tokens: 5, output_tokens: out }, content: [block] } });
  const claude = await readSession(put('claude.jsonl', [
    { timestamp: '2026-12-01T00:00:00Z', type: 'user', message: { role: 'user', content: '接手 先读规程' } },
    reply(1, { type: 'text', text: '好' }), reply(7, { type: 'tool_use', name: 'Read', input: {} }),
  ]));
  assert.deepEqual(claude.calls.map(({ read, fresh, out }) => [read, fresh, out]), [[5, 10, 7]]);
  assert.equal(claude.tools.length, 1);
  const a = analyse([codex, claude, { ...claude, name: 'b' }]);
  assert.equal(a.total.cold, 1);
  assert.deepEqual(a.tools[0], ['shell {"cmd":"npm test"}', 3]);
  assert.deepEqual(a.prompts, [['接手 先读规程', 3]]);
  assert.match(render(a), /冷启动/);
  assert.match(render(analyse([])), /没有读到/);
  assert.equal((await readSession(join(dir, 'rollout.jsonl'), Date.parse('2026-12-01T01:00:00Z'))).calls.length, 1);
});
