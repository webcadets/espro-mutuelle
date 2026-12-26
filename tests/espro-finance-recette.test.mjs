// ESPRO phase 2: deterministic reference calculations on fictitious amounts only.
// Standalone regression: node --test tests/espro-finance-recette.test.mjs
// No production imports, database access, API calls or npm dependencies.
import test from 'node:test';
import assert from 'node:assert/strict';

const gcd = (a, b) => b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b);
function q(n, d = 1n) {
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}
const add = (a, b) => q(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a, b) => q(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a, b) => q(a.n * b.n, a.d * b.d);
const loan = principal => {
  const interest = mul(q(principal), q(1n, 10n));
  const total = add(q(principal), interest);
  return { interest, total, installment: mul(total, q(1n, 10n)) };
};
function savings(months) {
  let balance = q(0n), deposits = q(0n), withdrawals = q(0n), interest = q(0n);
  const rows = [];
  for (const [deposit, withdrawal] of months) {
    const base = sub(add(balance, q(deposit)), q(withdrawal));
    // No overdraft policy is inferred; all fixtures have non-negative bases.
    assert(base.n >= 0n);
    const earned = mul(base, q(163n, 40000n)); // 0.004075 exactly
    balance = add(base, earned);
    deposits = add(deposits, q(deposit));
    withdrawals = add(withdrawals, q(withdrawal));
    interest = add(interest, earned);
    rows.push({ earned, balance });
  }
  return { rows, deposits, withdrawals, interest, balance };
}
// Display to 2 decimals only. Accounting rounding policy is not defined.
function display(a) {
  assert(a.n >= 0n);
  const cents = (a.n * 200n + a.d) / (2n * a.d);
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
}

test('loan: 10% once, ten equal instalments', () => {
  const r = loan(200000n);
  assert.deepEqual(r, { interest: q(20000n), total: q(220000n), installment: q(22000n) });
  assert.deepEqual(mul(r.installment, q(10n)), r.total);
});
test('monthly savings: capitalisation, withdrawal and exact reconciliation', () => {
  const r = savings([[100000n, 0n], [100000n, 0n], [100000n, 50000n]]);
  assert.deepEqual(r.deposits, q(300000n));
  assert.deepEqual(r.withdrawals, q(50000n));
  assert.deepEqual(r.rows.map(x => display(x.earned)), ['407.50', '816.66', '1023.74']);
  assert.deepEqual(r.rows.map(x => display(x.balance)), ['100407.50', '201224.16', '252247.90']);
  assert.equal(display(r.interest), '2247.90');
  assert.equal(display(r.balance), '252247.90');
  assert.deepEqual(r.balance, add(sub(r.deposits, r.withdrawals), r.interest));
});
test('prior interest is capitalised even with no new monthly deposit', () => {
  const r = savings([[100000n, 0n], [0n, 0n]]);
  assert.equal(display(r.rows[1].earned), '409.16');
  assert.equal(display(r.balance), '100816.66');
});
test('zero balance and full withdrawal before interest earn zero', () => {
  const r = savings([[100000n, 100000n], [0n, 0n]]);
  assert.deepEqual(r.balance, q(0n));
  assert.deepEqual(r.interest, q(0n));
});
test('reject the observed erroneous GLM output as a regression', () => {
  const r = savings([[100000n, 0n], [100000n, 0n], [100000n, 50000n]]);
  assert.notEqual(display(r.interest), '2246.66');
  assert.notEqual(display(r.balance), '252246.66');
});
