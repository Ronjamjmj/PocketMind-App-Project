import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialAppState } from '../data/categories';
import { evaluateThresholdNotifications, reconcileNotifications } from './notifications';

test('evaluateThresholdNotifications triggers 80% warning and 100% critical alerts for groceries and entertainment', () => {
  const state = createInitialAppState();
  const expenses = {
    rent: 500,
    groceries: 260, // 260 / 320 = 81% -> triggers 80% warning
    dining: 40,
    transport: 20,
    shopping: 20,
    subscriptions: 10,
    utilities: 50,
    health: 0,
    leisure: 115, // 115 / 100 = 115% -> triggers 100% critical (Entertainment)
  };

  const alerts = evaluateThresholdNotifications(
    expenses,
    state.budgets,
    '2026-12',
    'EUR',
    state.fxRatesToEur,
    '2026-12-05T10:00:00Z'
  );

  assert.equal(alerts.length, 2);
  assert.equal(alerts[0].category, 'leisure');
  assert.equal(alerts[0].thresholdPct, 100);
  assert.equal(alerts[0].severity, 'critical');
  assert.match(alerts[0].title, /Entertainment reached 100%/);

  assert.equal(alerts[1].category, 'groceries');
  assert.equal(alerts[1].thresholdPct, 80);
  assert.equal(alerts[1].severity, 'warning');
  assert.match(alerts[1].title, /Groceries reached 80%/);
});

test('reconcileNotifications identifies newly crossed thresholds and preserves read status', () => {
  const state = createInitialAppState();
  const firstRun = evaluateThresholdNotifications(
    {
      rent: 0,
      groceries: 265, // 83%
      dining: 0,
      transport: 0,
      shopping: 0,
      subscriptions: 0,
      utilities: 0,
      health: 0,
      leisure: 0,
    },
    state.budgets,
    '2026-12',
    'EUR',
    state.fxRatesToEur,
    '2026-12-05T10:00:00Z'
  );

  const step1 = reconcileNotifications([], firstRun);
  assert.equal(step1.newlyTriggered.length, 1);
  assert.equal(step1.nextNotifications[0].thresholdPct, 80);

  // User marks 80% groceries notification as read
  const readList = step1.nextNotifications.map((n) => ({ ...n, isRead: true }));

  // Later, groceries crosses 100%
  const secondRun = evaluateThresholdNotifications(
    {
      rent: 0,
      groceries: 330, // 103%
      dining: 0,
      transport: 0,
      shopping: 0,
      subscriptions: 0,
      utilities: 0,
      health: 0,
      leisure: 0,
    },
    state.budgets,
    '2026-12',
    'EUR',
    state.fxRatesToEur,
    '2026-12-05T12:00:00Z'
  );

  const step2 = reconcileNotifications(readList, secondRun);
  assert.equal(step2.newlyTriggered.length, 1);
  assert.equal(step2.newlyTriggered[0].thresholdPct, 100);
  assert.equal(step2.newlyTriggered[0].isRead, false);
});
