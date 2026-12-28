import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { makeCode, readCode, restore } from '../shared/backup.js';

function fakeStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { get length() { return m.size; }, key: i => [...m.keys()][i], getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k), m };
}
test('a backup code carries progress to another device', () => {
  const code = makeCode(fakeStorage({ 'lpg:a': '{"x":"caf\u00e9"}', other: 'no' }));
  const b = fakeStorage({ 'lpg:old': '1', other: 'mine' });
  restore(readCode(` ${code.slice(0, 9)}\n${code.slice(9)} `), b);
  assert.deepEqual([...b.m], [['other', 'mine'], ['lpg:a', '{"x":"caf\u00e9"}']]);
});
test('a backup code keeps badges and coins to play with, but not where every coin lies', () => {
  const code = makeCode(fakeStorage({ 'lpg:piggies': '{"badges":[2],"coins":[1,2,3],"toys":[[0]]}', 'lpg:pusher': '{"pot":9,"coins":[1]}' }));
  assert.deepEqual(readCode(code), { piggies: '{"badges":[2]}', pusher: '{"pot":9}' });
});
test('damaged codes are refused', () => {
  for (const c of ['', 'hello', 'LPG1.', 'LPG1.%%%', 'LPG1.' + btoa('[1]'), 'LPG1.' + btoa('{"a":"{"}')]) assert.equal(readCode(c), null);
});
test('the offline file list is up to date', () => {
  execFileSync(process.execPath, ['tools/build-sw.js', '--check'], { stdio: 'pipe' });
});
