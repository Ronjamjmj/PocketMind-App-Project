import { EXPENSE_CATEGORIES } from '../data/categories';
import type {
  BudgetNotificationItem,
  CategoryBudgetEntry,
  CurrencyCode,
  ExpenseCategoryId,
} from '../types/finance';
import { convertAmount, formatMoney } from './finance';

export function evaluateThresholdNotifications(
  expenseByCategory: Record<ExpenseCategoryId, number>,
  budgets: Record<ExpenseCategoryId, CategoryBudgetEntry>,
  monthKey: string,
  displayCurrency: CurrencyCode,
  fxRatesToEur: Record<CurrencyCode, number>,
  nowIso = new Date().toISOString()
): BudgetNotificationItem[] {
  const triggered: BudgetNotificationItem[] = [];

  for (const cat of EXPENSE_CATEGORIES) {
    const budget = budgets[cat.id];
    if (!budget || budget.monthlyLimit <= 0) continue;

    const limit = convertAmount(
      budget.monthlyLimit,
      budget.currency,
      displayCurrency,
      fxRatesToEur
    );
    const spent = expenseByCategory[cat.id] || 0;
    const utilizationPct = limit > 0 ? Math.round((spent / limit) * 100) : 0;

    if (utilizationPct >= 100) {
      triggered.push({
        id: `notif-${monthKey}-${cat.id}-100`,
        monthKey,
        category: cat.id,
        thresholdPct: 100,
        utilizationPct,
        title: `${cat.label} reached 100% of budget`,
        message: `You spent ${formatMoney(spent, displayCurrency)} of your ${formatMoney(limit, displayCurrency)} ${cat.label} budget (${utilizationPct}%).`,
        severity: 'critical',
        isRead: false,
        createdAt: nowIso,
      });
    } else if (utilizationPct >= 80) {
      triggered.push({
        id: `notif-${monthKey}-${cat.id}-80`,
        monthKey,
        category: cat.id,
        thresholdPct: 80,
        utilizationPct,
        title: `${cat.label} reached 80% of budget`,
        message: `${utilizationPct}% used (${formatMoney(spent, displayCurrency)} / ${formatMoney(limit, displayCurrency)}) in ${cat.label}.`,
        severity: 'warning',
        isRead: false,
        createdAt: nowIso,
      });
    }
  }

  return triggered.sort((a, b) => {
    if (a.thresholdPct !== b.thresholdPct) return b.thresholdPct - a.thresholdPct;
    return b.utilizationPct - a.utilizationPct;
  });
}

export function reconcileNotifications(
  existing: BudgetNotificationItem[],
  evaluated: BudgetNotificationItem[]
): {
  nextNotifications: BudgetNotificationItem[];
  newlyTriggered: BudgetNotificationItem[];
} {
  const existingMap = new Map<string, BudgetNotificationItem>();
  for (const item of existing) {
    existingMap.set(`${item.monthKey}:${item.category}:${item.thresholdPct}`, item);
  }

  const newlyTriggered: BudgetNotificationItem[] = [];
  const mergedCurrentKeys = new Set<string>();
  const updatedCurrent: BudgetNotificationItem[] = [];

  for (const ev of evaluated) {
    const key = `${ev.monthKey}:${ev.category}:${ev.thresholdPct}`;
    mergedCurrentKeys.add(key);
    const prev = existingMap.get(key);
    if (prev) {
      updatedCurrent.push({
        ...ev,
        isRead: prev.isRead,
        createdAt: prev.createdAt,
      });
    } else {
      updatedCurrent.push(ev);
      newlyTriggered.push(ev);
    }
  }

  // Retain historical notifications from other months
  const otherMonths = existing.filter(
    (item) => !mergedCurrentKeys.has(`${item.monthKey}:${item.category}:${item.thresholdPct}`)
  );

  const nextNotifications = [...updatedCurrent, ...otherMonths].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  return { nextNotifications, newlyTriggered };
}
