import { CURRENCIES, EXPENSE_CATEGORIES, getCategoryMeta } from '../data/categories';
import type {
  AlertSettings,
  BudgetAlert,
  CategoryBudgetEntry,
  CurrencyCode,
  ExpenseCategoryId,
  IncomeCategoryId,
  MonthlySummary,
  SavingTip,
  Transaction,
} from '../types/finance';

export function convertAmount(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  fxRatesToEur: Record<CurrencyCode, number>
): number {
  if (!Number.isFinite(amount)) return 0;
  if (from === to) return amount;
  const fromRate = fxRatesToEur[from] || 1;
  const toRate = fxRatesToEur[to] || 1;
  const amountInEur = amount / fromRate;
  return amountInEur * toRate;
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  options?: { compact?: boolean; signed?: boolean }
): string {
  const meta = CURRENCIES[currency];
  const decimals = options?.compact && Math.abs(amount) >= 100 ? 0 : meta.decimals;
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);
  const prefix = amount < 0 ? '-' : options?.signed && amount > 0 ? '+' : '';
  return `${prefix}${meta.symbol}${formatted}`;
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return monthKey;
  const date = new Date(Date.UTC(year, month - 1, 1));
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
}

export function getAvailableMonths(transactions: Transaction[], activeMonthKey: string): string[] {
  const set = new Set<string>([activeMonthKey]);
  for (const tx of transactions) {
    if (tx.date && tx.date.length >= 7) {
      set.add(getMonthKey(tx.date));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function getDaysInMonth(monthKey: string): number {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return 30;
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function calculateMonthlySummary(
  transactions: Transaction[],
  monthKey: string,
  displayCurrency: CurrencyCode,
  fxRatesToEur: Record<CurrencyCode, number>
): MonthlySummary {
  const incomeByCategory: Record<IncomeCategoryId, number> = {
    salary: 0,
    vinted: 0,
    refunds: 0,
    freelance: 0,
    gifts: 0,
  };
  const expenseByCategory: Record<ExpenseCategoryId, number> = {
    rent: 0,
    groceries: 0,
    dining: 0,
    transport: 0,
    shopping: 0,
    subscriptions: 0,
    utilities: 0,
    health: 0,
    leisure: 0,
  };

  const daysInMonth = getDaysInMonth(monthKey);
  const dailyMap = new Array<number>(daysInMonth).fill(0);

  let income = 0;
  let expenses = 0;
  let transactionCount = 0;

  for (const tx of transactions) {
    if (getMonthKey(tx.date) !== monthKey) continue;
    transactionCount += 1;
    const val = convertAmount(tx.amount, tx.currency, displayCurrency, fxRatesToEur);
    if (tx.type === 'income') {
      income += val;
      if (tx.category in incomeByCategory) {
        incomeByCategory[tx.category as IncomeCategoryId] += val;
      }
    } else {
      expenses += val;
      if (tx.category in expenseByCategory) {
        expenseByCategory[tx.category as ExpenseCategoryId] += val;
      }
      const dayNum = Number(tx.date.slice(8, 10));
      if (dayNum >= 1 && dayNum <= daysInMonth) {
        dailyMap[dayNum - 1] += val;
      }
    }
  }

  let running = 0;
  const dailySpend = dailyMap.map((amt, idx) => {
    running += amt;
    return {
      day: idx + 1,
      amount: Number(amt.toFixed(2)),
      cumulative: Number(running.toFixed(2)),
    };
  });

  const netSaved = income - expenses;
  const savingsRatePct = income > 0 ? Math.round((netSaved / income) * 1000) / 10 : 0;

  return {
    monthKey,
    income,
    expenses,
    netSaved,
    savingsRatePct,
    incomeByCategory,
    expenseByCategory,
    dailySpend,
    transactionCount,
  };
}

export function evaluateBudgetAlerts(
  expenseByCategory: Record<ExpenseCategoryId, number>,
  budgets: Record<ExpenseCategoryId, CategoryBudgetEntry>,
  alertSettings: AlertSettings,
  displayCurrency: CurrencyCode,
  fxRatesToEur: Record<CurrencyCode, number>,
  referenceDayOfMonth = 5,
  daysInMonth = 31
): BudgetAlert[] {
  const alerts: BudgetAlert[] = [];
  let totalBudget = 0;
  let totalSpent = 0;

  for (const cat of EXPENSE_CATEGORIES) {
    const budgetEntry = budgets[cat.id];
    if (!budgetEntry || budgetEntry.monthlyLimit <= 0) continue;
    const limit = convertAmount(
      budgetEntry.monthlyLimit,
      budgetEntry.currency,
      displayCurrency,
      fxRatesToEur
    );
    const spent = expenseByCategory[cat.id] || 0;
    totalBudget += limit;
    totalSpent += spent;

    const utilizationPct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
    if (utilizationPct >= 100) {
      alerts.push({
        id: `alert-over-${cat.id}`,
        category: cat.id,
        title: `${cat.label} over budget`,
        message: `You spent ${formatMoney(spent, displayCurrency)} of your ${formatMoney(limit, displayCurrency)} limit (${utilizationPct}%).`,
        severity: 'critical',
        utilizationPct,
        spent,
        limit,
      });
    } else if (utilizationPct >= alertSettings.warningThresholdPct) {
      alerts.push({
        id: `alert-warn-${cat.id}`,
        category: cat.id,
        title: `${cat.label} nearing limit`,
        message: `${utilizationPct}% used (${formatMoney(spent, displayCurrency)} / ${formatMoney(limit, displayCurrency)}).`,
        severity: 'warning',
        utilizationPct,
        spent,
        limit,
      });
    }
  }

  if (alertSettings.paceAlertEnabled && totalBudget > 0) {
    const expectedPacePct = Math.round((referenceDayOfMonth / daysInMonth) * 100);
    const actualPct = Math.round((totalSpent / totalBudget) * 100);
    // Excluding fixed day-1 rent skew? Check non-rent discretionary pace or total if > expected + 20%
    if (actualPct > expectedPacePct + 25) {
      alerts.push({
        id: 'alert-pace-month',
        title: 'Early-month spend pace',
        message: `${actualPct}% of monthly budgets spent by day ${referenceDayOfMonth} (typical pace: ${expectedPacePct}%).`,
        severity: 'info',
        utilizationPct: actualPct,
        spent: totalSpent,
        limit: totalBudget,
      });
    }
  }

  const severityOrder = { critical: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => {
    if (severityOrder[a.severity] !== severityOrder[b.severity]) {
      return severityOrder[a.severity] - severityOrder[b.severity];
    }
    return b.utilizationPct - a.utilizationPct;
  });
}

export function generateSavingTips(
  summary: MonthlySummary,
  budgets: Record<ExpenseCategoryId, CategoryBudgetEntry>,
  displayCurrency: CurrencyCode,
  fxRatesToEur: Record<CurrencyCode, number>,
  appliedTipIds: string[]
): SavingTip[] {
  const tips: SavingTip[] = [];
  const diningSpend = summary.expenseByCategory.dining || 0;
  const subsSpend = summary.expenseByCategory.subscriptions || 0;
  const groceriesSpend = summary.expenseByCategory.groceries || 0;
  const shoppingSpend = summary.expenseByCategory.shopping || 0;
  const vintedIncome = summary.incomeByCategory.vinted || 0;
  const diningBudget = convertAmount(
    budgets.dining.monthlyLimit,
    budgets.dining.currency,
    displayCurrency,
    fxRatesToEur
  );

  if (diningSpend > diningBudget * 0.35 || diningSpend > 0) {
    const saveEst = Math.max(
      convertAmount(35, 'EUR', displayCurrency, fxRatesToEur),
      diningSpend * 0.25
    );
    tips.push({
      id: 'tip-dining-batch',
      title: 'Swap 2 takeout lunches for home prep',
      body: `You have spent ${formatMoney(diningSpend, displayCurrency)} on dining & coffee this month. Brewing morning coffee at home 3 days a week keeps this under your cap.`,
      potentialMonthlySaving: Number(saveEst.toFixed(0)),
      category: 'dining',
      tag: 'Dining Habit',
      personalized: true,
    });
  }

  if (subsSpend > 0) {
    const saveEst = Math.max(
      convertAmount(12, 'EUR', displayCurrency, fxRatesToEur),
      subsSpend * 0.35
    );
    tips.push({
      id: 'tip-sub-audit',
      title: 'Rotate 1 streaming or app subscription',
      body: `Your recurring subscriptions total ${formatMoney(subsSpend, displayCurrency)} this month. Pausing one unused service for 60 days unlocks instant savings.`,
      potentialMonthlySaving: Number(saveEst.toFixed(0)),
      category: 'subscriptions',
      tag: 'Subscriptions',
      personalized: true,
    });
  }

  if (vintedIncome > 0) {
    const boostEst = convertAmount(40, 'EUR', displayCurrency, fxRatesToEur);
    tips.push({
      id: 'tip-vinted-sweep',
      title: 'Auto-sweep Vinted payouts to your Safety Cushion',
      body: `Nice momentum: you earned ${formatMoney(vintedIncome, displayCurrency)} reselling on Vinted! Moving resale payouts straight to a savings goal protects them from casual spending.`,
      potentialMonthlySaving: Number(boostEst.toFixed(0)),
      tag: 'Side Hustle Boost',
      personalized: true,
    });
  }

  if (groceriesSpend > 0) {
    const saveEst = Math.max(
      convertAmount(30, 'EUR', displayCurrency, fxRatesToEur),
      groceriesSpend * 0.12
    );
    tips.push({
      id: 'tip-grocery-list',
      title: 'Shop pantry-first before weekly grocery runs',
      body: `Building meals around 3 ingredients already in your pantry trims average supermarket baskets by 12–15%.`,
      potentialMonthlySaving: Number(saveEst.toFixed(0)),
      category: 'groceries',
      tag: 'Groceries',
      personalized: true,
    });
  }

  if (shoppingSpend >= 0) {
    tips.push({
      id: 'tip-48h-rule',
      title: 'Use the 48-hour wishlist rule',
      body: 'Wait 48 hours before buying non-essential items online. Roughly 60% of impulse cart items lose urgency after two sleeps.',
      potentialMonthlySaving: Math.round(convertAmount(45, 'EUR', displayCurrency, fxRatesToEur)),
      category: 'shopping',
      tag: 'Mindful Spend',
      personalized: shoppingSpend > 0,
    });
  }

  tips.push({
    id: 'tip-no-spend-weekend',
    title: 'Schedule 2 No-Spend Days every week',
    body: 'Pick two days a week where only pre-packed food and free transit/walks happen. Track your streak in the No-Spend widget to gamify your month.',
    potentialMonthlySaving: Math.round(convertAmount(50, 'EUR', displayCurrency, fxRatesToEur)),
    tag: 'Weekly Challenge',
    personalized: false,
  });

  // Sort unapplied personalized tips first
  return tips.sort((a, b) => {
    const aApplied = appliedTipIds.includes(a.id) ? 1 : 0;
    const bApplied = appliedTipIds.includes(b.id) ? 1 : 0;
    if (aApplied !== bApplied) return aApplied - bApplied;
    if (a.personalized !== b.personalized) return a.personalized ? -1 : 1;
    return b.potentialMonthlySaving - a.potentialMonthlySaving;
  });
}

function escapeCsvCell(value: string | number | boolean | undefined): string {
  const str = value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function transactionsToCsv(
  transactions: Transaction[],
  displayCurrency: CurrencyCode,
  fxRatesToEur: Record<CurrencyCode, number>
): string {
  const header = [
    'Date',
    'Type',
    'Category',
    'Title',
    'Original Amount',
    'Original Currency',
    `Converted (${displayCurrency})`,
    'Recurring',
    'Note',
  ].join(',');

  const rows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((tx) => {
      const converted = convertAmount(tx.amount, tx.currency, displayCurrency, fxRatesToEur);
      return [
        escapeCsvCell(tx.date),
        escapeCsvCell(tx.type),
        escapeCsvCell(getCategoryMeta(tx.category).label),
        escapeCsvCell(tx.title),
        escapeCsvCell(tx.amount.toFixed(2)),
        escapeCsvCell(tx.currency),
        escapeCsvCell(converted.toFixed(2)),
        escapeCsvCell(tx.recurring ? 'Yes' : 'No'),
        escapeCsvCell(tx.note || ''),
      ].join(',');
    });

  return [header, ...rows].join('\n');
}
