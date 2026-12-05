import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialAppState, DEFAULT_FX_RATES } from '../data/categories';
import {
  calculateMonthlySummary,
  convertAmount,
  evaluateBudgetAlerts,
  formatMoney,
  generateSavingTips,
  transactionsToCsv,
} from './finance';

test('convertAmount converts accurately between currencies', () => {
  // 100 EUR -> USD (rate 1.08) = 108
  assert.equal(Number(convertAmount(100, 'EUR', 'USD', DEFAULT_FX_RATES).toFixed(2)), 108);
  // 108 USD -> EUR = 100
  assert.equal(Number(convertAmount(108, 'USD', 'EUR', DEFAULT_FX_RATES).toFixed(2)), 100);
  // 84 GBP -> USD = 100 EUR * 1.08 = 108
  assert.equal(Number(convertAmount(84, 'GBP', 'USD', DEFAULT_FX_RATES).toFixed(2)), 108);
  // Same currency stays identical
  assert.equal(convertAmount(42.5, 'EUR', 'EUR', DEFAULT_FX_RATES), 42.5);
});

test('formatMoney respects currency symbols and JPY zero decimals', () => {
  assert.equal(formatMoney(1234.5, 'EUR'), '€1,234.50');
  assert.equal(formatMoney(-42, 'USD'), '-$42.00');
  assert.equal(formatMoney(1500, 'JPY'), '¥1,500');
  assert.equal(formatMoney(65, 'EUR', { signed: true }), '+€65.00');
});

test('calculateMonthlySummary aggregates income sources, expenses, and savings rate', () => {
  const state = createInitialAppState();
  const summary = calculateMonthlySummary(state.transactions, '2026-12', 'EUR', state.fxRatesToEur);

  // Dec income: 3150 salary + 42 vinted + 58.9 refunds + 26 vinted = 3276.9
  assert.equal(Number(summary.income.toFixed(2)), 3276.9);
  assert.equal(Number(summary.incomeByCategory.vinted.toFixed(2)), 68);
  assert.equal(Number(summary.incomeByCategory.refunds.toFixed(2)), 58.9);
  assert.ok(summary.expenses > 1300);
  assert.ok(summary.netSaved > 1500);
  assert.ok(summary.savingsRatePct > 40);
  assert.equal(summary.dailySpend.length, 31);
});

test('evaluateBudgetAlerts triggers warning and critical thresholds accurately', () => {
  const state = createInitialAppState();
  const expenses = {
    rent: 1150, // > 1100 limit -> 105% critical
    groceries: 272, // 272 / 320 = 85% -> warning (>= 80%)
    dining: 50, // 33% -> ok
    transport: 40,
    shopping: 20,
    subscriptions: 15,
    utilities: 90,
    health: 0,
    leisure: 0,
  };

  const alerts = evaluateBudgetAlerts(
    expenses,
    state.budgets,
    { warningThresholdPct: 80, paceAlertEnabled: false },
    'EUR',
    state.fxRatesToEur
  );

  assert.equal(alerts.length, 2);
  assert.equal(alerts[0].category, 'rent');
  assert.equal(alerts[0].severity, 'critical');
  assert.equal(alerts[1].category, 'groceries');
  assert.equal(alerts[1].severity, 'warning');
});

test('generateSavingTips produces personalized tips with positive savings estimates', () => {
  const state = createInitialAppState();
  const summary = calculateMonthlySummary(state.transactions, '2026-12', 'EUR', state.fxRatesToEur);
  const tips = generateSavingTips(summary, state.budgets, 'EUR', state.fxRatesToEur, []);

  assert.ok(tips.length >= 4);
  assert.ok(tips.some((t) => t.id === 'tip-vinted-sweep' && t.personalized));
  assert.ok(tips.every((t) => t.potentialMonthlySaving > 0));
});

test('transactionsToCsv outputs valid CSV header and rows', () => {
  const state = createInitialAppState();
  const csv = transactionsToCsv(state.transactions.slice(0, 2), 'EUR', state.fxRatesToEur);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].startsWith('Date,Type,Category,Title,'));
});
