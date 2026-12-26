import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { START, addMonths, clean, dateOf, indexOf, isDate, isOpen, monthShape, resultAt, solvedIn, todayOf, weekday, withResult, wrap } from '../flow/js/daily.js';

test('days count on through year ends and leap days', () => {
  assert.equal(indexOf(START), 0);
  assert.equal(dateOf(6), '2027-01-01');
  assert.equal(indexOf('2027-12-26'), 365);
  assert.equal(indexOf('2028-03-01') - indexOf('2028-02-28'), 2);
  assert.equal(indexOf('2027-03-01') - indexOf('2027-02-28'), 1);
  assert.equal(indexOf('2028-12-26'), 731);
  for (let i = 0; i < 3000; i++) assert.equal(indexOf(dateOf(i)), i);
});

test('only real dates are accepted', () => {
  for (const ok of [START, '2028-02-29', '2027-12-31']) assert.ok(isDate(ok), ok);
  for (const bad of ['2027-02-29', '2027-13-01', '2027-00-10', '2027-1-1', '2027-04-31', '', 'today', undefined, null, '2027-01-01x', '0000-01-01']) assert.ok(!isDate(bad), String(bad));
});

test('open from the start day up to today', () => {
  assert.ok(isOpen('2027-01-01', '2027-01-01'));
  assert.ok(!isOpen('2027-01-02', '2027-01-01'));
  assert.ok(!isOpen('2026-12-25', '2027-01-01'));
  assert.ok(isOpen(START, '2020-01-01'), 'a slow clock still has one puzzle');
});

test('months: length, first weekday and stepping', () => {
  assert.deepEqual(monthShape('2026-12'), { lead: 1, days: 31 });
  assert.deepEqual(monthShape('2027-02'), { lead: 0, days: 28 });
  assert.deepEqual(monthShape('2028-02'), { lead: 1, days: 29 });
  assert.equal(weekday('2026-12-26'), 5);
  assert.equal(weekday('1969-12-31'), 2);
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2027-01', -1), '2026-12');
  assert.equal(addMonths('2027-05', 24), '2029-05');
});

test('levels repeat after the last one', () => {
  assert.equal(wrap(369, 370), 369);
  assert.equal(wrap(370, 370), 0);
  assert.equal(wrap(-1, 370), 369);
});

test('today is the local date, and midnight is right on clock-change days', () => {
  const run = (TZ, iso) => execFileSync(process.execPath, ['--input-type=module', '-e',
    `import { todayOf, msToMidnight } from ${JSON.stringify(new URL('../flow/js/daily.js', import.meta.url).href)};
     const d = new Date('${iso}'); console.log(todayOf(d), msToMidnight(d) / 36e5);`], { env: { ...process.env, TZ }, encoding: 'utf8' }).trim();
  assert.equal(run('Pacific/Auckland', '2026-12-31T12:00:00Z'), '2027-01-01 23');
  assert.equal(run('America/Los_Angeles', '2027-01-01T05:00:00Z'), '2026-12-31 3');
  assert.equal(run('Europe/London', '2027-03-28T00:00:00Z'), '2027-03-28 23');
  assert.equal(run('Europe/London', '2027-10-30T23:00:00Z'), '2027-10-31 25');
  assert.equal(run('Europe/London', '2027-07-01T23:30:00Z'), '2027-07-02 23.5');
  assert.equal(todayOf(new Date(2028, 1, 29, 23, 59, 59)), '2028-02-29');
});

test('results are kept, never lowered, and damaged data is tolerated', () => {
  assert.equal(withResult('', 3, 1), '0001');
  assert.equal(withResult('0001', 3, 2), '0002');
  assert.equal(withResult('0002', 3, 1), '0002');
  assert.equal(withResult('0101', 0, 2), '2101');
  assert.equal(withResult('01', -1, 2), '01');
  for (const bad of [null, undefined, 7, {}, [1, 2], true]) assert.equal(clean(bad), '');
  assert.equal(clean('1x2?'), '1020');
  assert.equal(resultAt('12', 9), 0);
  assert.equal(resultAt('12', -1), 0);
});

test('solved count covers only that month', () => {
  const days = '1'.repeat(6) + '0120' + '1';  // 26-31 December, then 1-5 January
  assert.equal(solvedIn(days, '2026-12'), 6);
  assert.equal(solvedIn(days, '2027-01'), 3);
  assert.equal(solvedIn(days, '2027-02'), 0);
});
