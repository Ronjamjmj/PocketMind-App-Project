import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Flame,
  Lightbulb,
  PiggyBank,
  Plus,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { EXPENSE_CATEGORIES, getCategoryMeta } from '../data/categories';
import type {
  AppDataState,
  BudgetAlert,
  MonthlySummary,
  SavingTip,
  Transaction,
} from '../types/finance';
import { convertAmount, formatMoney, formatMonthLabel } from '../utils/finance';
import { CategoryIcon } from './CategoryIcon';
import type { TransactionDraft } from './TransactionModal';

interface OverviewPageProps {
  state: AppDataState;
  activeMonth: string;
  summary: MonthlySummary;
  alerts: BudgetAlert[];
  tips: SavingTip[];
  todayStr: string;
  onOpenAddModal: (preset?: Partial<TransactionDraft>) => void;
  onEditTransaction: (tx: Transaction) => void;
  onNavigate: (tab: 'activity' | 'analytics' | 'budgets' | 'backup') => void;
  onToggleNoSpendDay: (dateStr: string) => void;
  onBoostGoal: (goalId: string, amountInDisplayCurrency: number) => void;
  onToggleAppliedTip: (tipId: string) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  state,
  activeMonth,
  summary,
  alerts,
  tips,
  todayStr,
  onOpenAddModal,
  onEditTransaction,
  onNavigate,
  onToggleNoSpendDay,
  onBoostGoal,
  onToggleAppliedTip,
}) => {
  const [tipIndex, setTipIndex] = useState(0);
  const cur = state.primaryCurrency;
  const fx = state.fxRatesToEur;

  const recentTransactions = [...state.transactions]
    .filter((tx) => tx.date.startsWith(activeMonth))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  const primaryGoal = state.savingsGoals[0];
  const goalSaved = primaryGoal
    ? convertAmount(primaryGoal.savedAmount, primaryGoal.currency, cur, fx)
    : 0;
  const goalTarget = primaryGoal
    ? convertAmount(primaryGoal.targetAmount, primaryGoal.currency, cur, fx)
    : 1;
  const goalPct = primaryGoal ? Math.min(100, Math.round((goalSaved / goalTarget) * 100)) : 0;

  const isTodayNoSpend = state.noSpendDays.includes(todayStr);
  const monthNoSpendCount = state.noSpendDays.filter((d) => d.startsWith(activeMonth)).length;

  const topCategories = EXPENSE_CATEGORIES.map((cat) => {
    const spent = summary.expenseByCategory[cat.id] || 0;
    const budget = state.budgets[cat.id];
    const limit = budget ? convertAmount(budget.monthlyLimit, budget.currency, cur, fx) : 0;
    const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
    return { cat, spent, limit, pct };
  })
    .filter((row) => row.spent > 0 || row.limit > 0)
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 4);

  const activeTip = tips.length > 0 ? tips[tipIndex % tips.length] : null;
  const isTipApplied = activeTip ? state.appliedTipIds.includes(activeTip.id) : false;

  const ringRadius = 38;
  const ringCirc = 2 * Math.PI * ringRadius;
  const clampedSavingsRate = Math.max(0, Math.min(100, summary.savingsRatePct));
  const ringOffset = ringCirc - (clampedSavingsRate / 100) * ringCirc;

  const boostStep = Math.round(convertAmount(25, 'EUR', cur, fx));
  const extraIncome =
    (summary.incomeByCategory.vinted || 0) +
    (summary.incomeByCategory.freelance || 0) +
    (summary.incomeByCategory.refunds || 0);
  const expenseRatioPct =
    summary.income > 0 ? Math.min(100, Math.round((summary.expenses / summary.income) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Row 1: Cashflow Hero Widget + Budget Alerts Widget */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Monthly Cashflow Hero Widget */}
        <section
          aria-label="Monthly Cashflow Summary"
          className="lg:col-span-7 bento-shadow rounded-3xl bg-[#A7F3D0] dark:bg-emerald-950/85 border-2 border-[#141824] dark:border-emerald-400/40 p-6 flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="sticker-badge -rotate-1 inline-block px-2.5 py-0.5 rounded-full bg-[#FDE047] text-[#141824] text-xs font-extrabold">
                Net saved in {formatMonthLabel(activeMonth)}
              </span>
              <p
                data-testid="hero-net-saved"
                className={`mt-1.5 text-3xl sm:text-4xl font-bold font-mono-num tracking-tight ${
                  summary.netSaved >= 0
                    ? 'text-slate-900 dark:text-white'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {formatMoney(summary.netSaved, cur, { signed: summary.netSaved > 0 })}
              </p>
            </div>

            {/* Savings Rate SVG Ring */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="relative w-22 h-22 flex items-center justify-center">
                <svg className="w-22 h-22 -rotate-90" viewBox="0 0 92 92" aria-hidden="true">
                  <circle
                    cx="46"
                    cy="46"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="8"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  <circle
                    cx="46"
                    cy="46"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                    className="text-teal-600 dark:text-teal-400 transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-sm font-bold font-mono-num text-slate-900 dark:text-white">
                    {Math.max(0, Math.round(summary.savingsRatePct))}%
                  </span>
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    saved
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Cashflow Allocation Bar */}
          <div className="my-5 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                Income used:{' '}
                <strong className="font-mono-num text-slate-800 dark:text-slate-200">
                  {expenseRatioPct}%
                </strong>
              </span>
              <span>
                Vinted &amp; Refunds:{' '}
                <strong className="font-mono-num text-emerald-600 dark:text-emerald-400">
                  +{formatMoney(extraIncome, cur)}
                </strong>
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-teal-100 dark:bg-teal-950/60 overflow-hidden flex">
              <div
                className="h-full bg-slate-800 dark:bg-slate-300 transition-all duration-500 rounded-l-full"
                style={{ width: `${expenseRatioPct}%` }}
              />
              <div
                className="h-full bg-teal-600 dark:bg-teal-500 transition-all duration-500"
                style={{ width: `${Math.max(0, 100 - expenseRatioPct)}%` }}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <ArrowUpRight size={14} className="text-emerald-600 dark:text-emerald-400" />
                <span>Total Income</span>
              </div>
              <p
                data-testid="hero-total-income"
                className="mt-1 text-lg sm:text-xl font-bold font-mono-num text-slate-900 dark:text-white"
              >
                {formatMoney(summary.income, cur)}
              </p>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <ArrowDownRight size={14} className="text-rose-600 dark:text-rose-400" />
                <span>Total Expenses</span>
              </div>
              <p
                data-testid="hero-total-expenses"
                className="mt-1 text-lg sm:text-xl font-bold font-mono-num text-slate-900 dark:text-white"
              >
                {formatMoney(summary.expenses, cur)}
              </p>
            </div>

            <div className="col-span-2 sm:col-span-1 flex sm:justify-end items-end">
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <TrendingUp size={15} className="text-teal-600 dark:text-teal-400" />
                View Analytics
              </button>
            </div>
          </div>
        </section>

        {/* Automated Budget Alerts Widget */}
        <section
          aria-label="Automated Budget Alerts"
          className="lg:col-span-5 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-extrabold text-[#141824] dark:text-white">
              Budget Alerts
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="sticker-badge px-2.5 py-1 rounded-full bg-[#FDE047] text-xs font-extrabold text-[#141824] whitespace-nowrap"
            >
              Thresholds ({state.alertSettings.warningThresholdPct}%)
            </button>
          </div>

          {alerts.length === 0 ? (
            <div className="flex-1 flex flex-col justify-center py-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    All spending categories are within limits
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    No category has crossed your {state.alertSettings.warningThresholdPct}% alert threshold yet.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <ul className="space-y-3 flex-1">
              {alerts.slice(0, 3).map((alert) => {
                const isCritical = alert.severity === 'critical';
                const isWarn = alert.severity === 'warning';
                return (
                  <li
                    key={alert.id}
                    className={`rounded-2xl p-3.5 flex items-start gap-3 ${
                      isCritical
                        ? 'bg-rose-50/80 dark:bg-rose-950/40'
                        : isWarn
                          ? 'bg-amber-50/80 dark:bg-amber-950/40'
                          : 'bg-sky-50/80 dark:bg-sky-950/40'
                    }`}
                  >
                    <div
                      className={`mt-0.5 shrink-0 ${
                        isCritical
                          ? 'text-rose-600 dark:text-rose-400'
                          : isWarn
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {isCritical ? <ShieldAlert size={18} /> : <AlertTriangle size={18} />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {alert.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-snug">
                        {alert.message}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <button
            type="button"
            onClick={() => onNavigate('budgets')}
            className="mt-4 w-full min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1 transition-colors"
          >
            Manage Category Limits
            <ChevronRight size={15} />
          </button>
        </section>
      </div>

      {/* Row 2: Three Fun Interactive iOS-Style Widgets */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Quick Log Shortcuts Widget */}
        <section
          aria-label="Quick Add Shortcuts"
          className="bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-extrabold text-[#141824] dark:text-white">
              Quick Log
            </h2>
            <span className="sticker-badge px-2.5 py-0.5 rounded-full bg-[#C7D2FE] text-[11px] font-extrabold text-[#141824]">1-tap presets</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              aria-label="Quick log Vinted Sale income"
              onClick={() =>
                onOpenAddModal({ type: 'income', category: 'vinted', title: 'Vinted Sale' })
              }
              className="bento-press min-h-[54px] p-3 rounded-2xl bg-[#BBF7D0] dark:bg-slate-800/70 border-2 border-[#141824] neo-shadow-sm text-left flex items-center gap-2.5 transition-all"
            >
              <CategoryIcon categoryId="vinted" size="sm" />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#141824] dark:text-white truncate">
                  Vinted Sale
                </p>
                <p className="text-[11px] font-bold text-[#052E16] dark:text-emerald-400">Income</p>
              </div>
            </button>

            <button
              type="button"
              aria-label="Quick log Refund income"
              onClick={() =>
                onOpenAddModal({ type: 'income', category: 'refunds', title: 'Store Refund' })
              }
              className="bento-press min-h-[54px] p-3 rounded-2xl bg-[#A5F3FC] dark:bg-slate-800/70 border-2 border-[#141824] neo-shadow-sm text-left flex items-center gap-2.5 transition-all"
            >
              <CategoryIcon categoryId="refunds" size="sm" />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#141824] dark:text-white truncate">
                  Refund
                </p>
                <p className="text-[11px] font-bold text-[#083344] dark:text-sky-400">Income</p>
              </div>
            </button>

            <button
              type="button"
              aria-label="Quick log Groceries expense"
              onClick={() =>
                onOpenAddModal({ type: 'expense', category: 'groceries', title: 'Groceries' })
              }
              className="bento-press min-h-[54px] p-3 rounded-2xl bg-[#FEF08A] dark:bg-slate-800/70 border-2 border-[#141824] neo-shadow-sm text-left flex items-center gap-2.5 transition-all"
            >
              <CategoryIcon categoryId="groceries" size="sm" />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#141824] dark:text-white truncate">
                  Groceries
                </p>
                <p className="text-[11px] font-bold text-[#422006] dark:text-slate-400">Expense</p>
              </div>
            </button>

            <button
              type="button"
              aria-label="Quick log Coffee expense"
              onClick={() =>
                onOpenAddModal({ type: 'expense', category: 'dining', title: 'Coffee & Bite' })
              }
              className="bento-press min-h-[54px] p-3 rounded-2xl bg-[#FED7AA] dark:bg-slate-800/70 border-2 border-[#141824] neo-shadow-sm text-left flex items-center gap-2.5 transition-all"
            >
              <CategoryIcon categoryId="dining" size="sm" />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#141824] dark:text-white truncate">
                  Coffee
                </p>
                <p className="text-[11px] font-bold text-[#431407] dark:text-slate-400">Expense</p>
              </div>
            </button>
          </div>
        </section>

        {/* Savings Goal & No-Spend Streak Fun Widget */}
        <section
          aria-label="Savings Jar and No-Spend Challenge"
          className="bento-shadow rounded-3xl bg-[#C7D2FE] dark:bg-indigo-950/75 border-2 border-[#141824] dark:border-slate-300/30 p-6 flex flex-col justify-between"
        >
          {primaryGoal ? (
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PiggyBank size={18} className="text-teal-600 dark:text-teal-400" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                    {primaryGoal.name}
                  </h2>
                </div>
                <span className="text-xs font-mono-num font-semibold text-teal-700 dark:text-teal-400">
                  {goalPct}%
                </span>
              </div>
              <p className="mt-1.5 text-xs font-mono-num text-slate-500 dark:text-slate-400">
                {formatMoney(goalSaved, cur)} of {formatMoney(goalTarget, cur)}
              </p>
              <div className="mt-3 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-teal-600 dark:bg-teal-500 transition-all duration-300"
                  style={{ width: `${goalPct}%` }}
                />
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Add a savings goal in Budgets.</p>
          )}

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame size={17} className="text-amber-500 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  {monthNoSpendCount} No-Spend {monthNoSpendCount === 1 ? 'Day' : 'Days'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">This month</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {primaryGoal && (
                <button
                  type="button"
                  onClick={() => onBoostGoal(primaryGoal.id, boostStep)}
                  className="min-h-[40px] px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                >
                  +{formatMoney(boostStep, cur, { compact: true })} Jar
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleNoSpendDay(todayStr)}
                aria-pressed={isTodayNoSpend}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  isTodayNoSpend
                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {isTodayNoSpend ? 'Logged Today' : 'No-Spend'}
              </button>
            </div>
          </div>
        </section>

        {/* Smart Saving Tip Spotlight Widget */}
        <section
          aria-label="Saving Tip Spotlight"
          className="md:col-span-2 lg:col-span-1 bento-shadow rounded-3xl bg-[#FEF08A] dark:bg-amber-950/75 border-2 border-[#141824] dark:border-slate-300/30 p-6 flex flex-col justify-between"
        >
          {activeTip && (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Lightbulb size={18} className="text-amber-500 shrink-0" />
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Saving Tip · {activeTip.tag}
                    </span>
                  </div>
                  <span className="text-xs font-mono-num font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    Save ~{formatMoney(activeTip.potentialMonthlySaving, cur, { compact: true })}/mo
                  </span>
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-white leading-snug">
                  {activeTip.title}
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeTip.body}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onToggleAppliedTip(activeTip.id)}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    isTipApplied
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {isTipApplied ? 'Applied' : 'Mark Applied'}
                </button>
                <button
                  type="button"
                  onClick={() => setTipIndex((i) => i + 1)}
                  className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors whitespace-nowrap"
                >
                  Next Tip
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Row 3: Category Budget Pulse + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Category Pulse */}
        <section
          aria-label="Top Category Budgets"
          className="lg:col-span-5 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6"
        >
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-extrabold text-[#141824] dark:text-white">
              Category Watch
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="text-xs font-extrabold text-[#4F46E5] dark:text-indigo-400 hover:underline whitespace-nowrap"
            >
              All budgets
            </button>
          </div>

          <div className="space-y-4">
            {topCategories.map(({ cat, spent, limit, pct }) => {
              const barColor =
                pct >= 100
                  ? 'bg-[#FF3B5C]'
                  : pct >= state.alertSettings.warningThresholdPct
                    ? 'bg-[#FDE047]'
                    : 'bg-[#00C853]';
              return (
                <div key={cat.id}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-extrabold text-[#141824] dark:text-slate-100">
                      {cat.label}
                    </span>
                    <span className="font-mono-num text-slate-600 dark:text-slate-400">
                      <strong className="text-[#141824] dark:text-white font-extrabold">
                        {formatMoney(spent, cur)}
                      </strong>{' '}
                      / {formatMoney(limit, cur)}
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-[#FFF8E7] dark:bg-slate-800 border-2 border-[#141824] overflow-hidden">
                    <div
                      className={`h-full rounded-full border-r-2 border-[#141824] transition-all duration-300 ${barColor}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Activity Feed */}
        <section
          aria-label="Recent Transactions"
          className="lg:col-span-7 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Recent Activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('activity')}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
            >
              See all ({summary.transactionCount})
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No transactions logged for {formatMonthLabel(activeMonth)} yet.
              </p>
              <button
                type="button"
                onClick={() => onOpenAddModal()}
                className="mt-3 min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus size={16} />
                Log First Entry
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTransactions.map((tx) => {
                const meta = getCategoryMeta(tx.category);
                const converted = convertAmount(tx.amount, tx.currency, cur, fx);
                const isIncome = tx.type === 'income';
                return (
                  <li key={tx.id}>
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      aria-label={`Edit ${tx.title}`}
                      className="w-full py-3.5 px-2 -mx-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/50 flex items-center justify-between gap-3 text-left transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CategoryIcon categoryId={tx.category} size="md" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {tx.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {meta.label} · {tx.date}
                            {tx.recurring ? ' · Monthly' : ''}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={`text-sm font-bold font-mono-num ${
                            isIncome
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {isIncome ? '+' : '-'}
                          {formatMoney(converted, cur)}
                        </p>
                        {tx.currency !== cur && (
                          <p className="text-[11px] font-mono-num text-slate-400 dark:text-slate-500">
                            {formatMoney(tx.amount, tx.currency)}
                          </p>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
