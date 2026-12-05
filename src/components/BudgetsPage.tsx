import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  Lightbulb,
  PiggyBank,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { EXPENSE_CATEGORIES } from '../data/categories';
import type {
  AppDataState,
  BudgetAlert,
  ExpenseCategoryId,
  MonthlySummary,
  SavingTip,
} from '../types/finance';
import { convertAmount, formatMoney } from '../utils/finance';
import { CategoryIcon } from './CategoryIcon';

interface BudgetsPageProps {
  state: AppDataState;
  summary: MonthlySummary;
  alerts: BudgetAlert[];
  tips: SavingTip[];
  onUpdateBudget: (category: ExpenseCategoryId, limitInDisplayCurrency: number) => void;
  onUpdateAlertSettings: (warningPct: number, paceAlertEnabled: boolean) => void;
  onAddGoal: (name: string, targetAmount: number) => void;
  onBoostGoal: (goalId: string, amountInDisplayCurrency: number) => void;
  onDeleteGoal: (goalId: string) => void;
  onToggleAppliedTip: (tipId: string) => void;
}

export const BudgetsPage: React.FC<BudgetsPageProps> = ({
  state,
  summary,
  alerts,
  tips,
  onUpdateBudget,
  onUpdateAlertSettings,
  onAddGoal,
  onBoostGoal,
  onDeleteGoal,
  onToggleAppliedTip,
}) => {
  const cur = state.primaryCurrency;
  const fx = state.fxRatesToEur;

  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [goalError, setGoalError] = useState<string | null>(null);

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGoalName.trim();
    const target = Number(newGoalTarget);
    if (!trimmed) {
      setGoalError('Enter a name for your savings goal.');
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      setGoalError('Enter a target amount greater than 0.');
      return;
    }
    onAddGoal(trimmed, target);
    setNewGoalName('');
    setNewGoalTarget('');
    setGoalError(null);
  };

  const quickDeposit = Math.round(convertAmount(50, 'EUR', cur, fx));

  return (
    <div className="space-y-6">
      {/* Automated Alert Configuration + Active Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section
          aria-label="Alert Threshold Settings"
          className="lg:col-span-5 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6 space-y-5"
        >
          <div className="flex items-center gap-2.5">
            <Bell size={18} className="text-teal-600 dark:text-teal-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Automated Budget Alerts
            </h2>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <label
                htmlFor="warning-threshold-range"
                className="font-semibold text-slate-700 dark:text-slate-200"
              >
                Warning threshold trigger
              </label>
              <span className="font-mono-num font-bold text-teal-700 dark:text-teal-400">
                {state.alertSettings.warningThresholdPct}% of limit
              </span>
            </div>
            <input
              id="warning-threshold-range"
              type="range"
              min={50}
              max={95}
              step={5}
              value={state.alertSettings.warningThresholdPct}
              onChange={(e) =>
                onUpdateAlertSettings(Number(e.target.value), state.alertSettings.paceAlertEnabled)
              }
              className="w-full accent-teal-600 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-mono-num text-slate-400 mt-1">
              <span>50%</span>
              <span>75%</span>
              <span>95%</span>
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 cursor-pointer min-h-[44px]">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Early-month spending pace alert
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Notify if spending runs ahead of calendar progress
              </p>
            </div>
            <input
              type="checkbox"
              checked={state.alertSettings.paceAlertEnabled}
              onChange={(e) =>
                onUpdateAlertSettings(state.alertSettings.warningThresholdPct, e.target.checked)
              }
              className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
            />
          </label>
        </section>

        <section
          aria-label="Active Alert Feed"
          className="lg:col-span-7 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
            Triggered Alerts ({alerts.length})
          </h2>
          {alerts.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              Every category is currently under your {state.alertSettings.warningThresholdPct}% warning threshold.
            </p>
          ) : (
            <ul className="space-y-3">
              {alerts.map((alert) => {
                const isCrit = alert.severity === 'critical';
                const isWarn = alert.severity === 'warning';
                return (
                  <li
                    key={alert.id}
                    className={`rounded-2xl p-4 flex items-start gap-3 ${
                      isCrit
                        ? 'bg-rose-50 dark:bg-rose-950/40'
                        : isWarn
                          ? 'bg-amber-50 dark:bg-amber-950/40'
                          : 'bg-sky-50 dark:bg-sky-950/40'
                    }`}
                  >
                    <div
                      className={`mt-0.5 shrink-0 ${
                        isCrit
                          ? 'text-rose-600 dark:text-rose-400'
                          : isWarn
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {isCrit ? <ShieldAlert size={18} /> : <AlertTriangle size={18} />}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {alert.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                        {alert.message}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Category Budgets Editor Grid */}
      <section
        aria-label="Category Monthly Limits"
        className="bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6"
      >
        <div className="mb-5">
          <h2 className="text-lg font-extrabold text-[#141824] dark:text-white">
            Monthly Category Thresholds ({cur})
          </h2>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">
            Adjust limits per category to receive automatic 80% and 100% threshold warnings.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {EXPENSE_CATEGORIES.map((cat) => {
            const entry = state.budgets[cat.id];
            const limit = entry
              ? Math.round(convertAmount(entry.monthlyLimit, entry.currency, cur, fx))
              : 0;
            const spent = summary.expenseByCategory[cat.id] || 0;
            const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
            const isOver = pct >= 100;
            const isWarn = !isOver && pct >= state.alertSettings.warningThresholdPct;

            return (
              <div
                key={cat.id}
                className={`bento-press rounded-2xl border-2 border-[#141824] neo-shadow-sm p-4 space-y-3 transition-all ${
                  isOver
                    ? 'bg-[#FECDD3] dark:bg-rose-950/40'
                    : isWarn
                      ? 'bg-[#FEF08A] dark:bg-amber-950/40'
                      : 'bg-[#FFF8E7] dark:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CategoryIcon categoryId={cat.id} size="sm" />
                    <span className="text-sm font-extrabold text-[#141824] dark:text-white truncate">
                      {cat.label}
                    </span>
                  </div>
                  <span
                    className={`sticker-badge px-2 py-0.5 rounded-full text-xs font-mono-num font-extrabold ${
                      isOver
                        ? 'bg-[#FF3B5C] text-white'
                        : isWarn
                          ? 'bg-[#FF6B00] text-white'
                          : 'bg-[#00C853] text-[#141824]'
                    }`}
                  >
                    {pct}%
                  </span>
                </div>

                <div className="h-3 rounded-full bg-white dark:bg-slate-800 border-2 border-[#141824] overflow-hidden">
                  <div
                    className={`h-full rounded-full border-r-2 border-[#141824] transition-all duration-300 ${
                      isOver
                        ? 'bg-[#FF3B5C]'
                        : isWarn
                          ? 'bg-[#FF6B00]'
                          : 'bg-[#00C853]'
                    }`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                    Spent: {formatMoney(spent, cur)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor={`budget-${cat.id}`}
                      className="text-xs text-slate-500 dark:text-slate-400"
                    >
                      Limit
                    </label>
                    <input
                      id={`budget-${cat.id}`}
                      type="number"
                      min={0}
                      step={10}
                      value={limit}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        onUpdateBudget(cat.id, val);
                      }}
                      className="w-24 min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-right text-xs font-mono-num font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Savings Goals + Saving Tips */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Savings Goals */}
        <section
          aria-label="Savings Goals"
          className="lg:col-span-5 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6 space-y-5"
        >
          <div className="flex items-center gap-2">
            <PiggyBank size={18} className="text-teal-600 dark:text-teal-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Savings Goals
            </h2>
          </div>

          <ul className="space-y-4">
            {state.savingsGoals.map((goal) => {
              const saved = convertAmount(goal.savedAmount, goal.currency, cur, fx);
              const target = convertAmount(goal.targetAmount, goal.currency, cur, fx);
              const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
              return (
                <li
                  key={goal.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {goal.name}
                    </p>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal.id)}
                      aria-label={`Delete goal ${goal.name}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono-num">
                    <span className="text-slate-600 dark:text-slate-300">
                      {formatMoney(saved, cur)} / {formatMoney(target, cur)}
                    </span>
                    <span className="font-bold text-teal-700 dark:text-teal-400">{pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-600 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onBoostGoal(goal.id, quickDeposit)}
                      className="min-h-[38px] px-3 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-700 dark:text-teal-300 text-xs font-semibold transition-colors"
                    >
                      + Deposit {formatMoney(quickDeposit, cur, { compact: true })}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          <form onSubmit={handleCreateGoal} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Create new savings goal
            </p>
            <div className="grid grid-cols-12 gap-2">
              <input
                type="text"
                aria-label="Goal name"
                placeholder="Goal name (e.g. New Laptop)"
                value={newGoalName}
                onChange={(e) => setNewGoalName(e.target.value)}
                className="col-span-7 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <input
                type="number"
                aria-label="Goal target amount"
                placeholder={`Target (${cur})`}
                min={1}
                value={newGoalTarget}
                onChange={(e) => setNewGoalTarget(e.target.value)}
                className="col-span-5 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            {goalError && <p className="text-xs text-rose-600">{goalError}</p>}
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus size={15} />
              Add Savings Goal
            </button>
          </form>
        </section>

        {/* Saving Tips Feed */}
        <section
          aria-label="Actionable Saving Tips"
          className="lg:col-span-7 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lightbulb size={18} className="text-amber-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Smart Saving Tips
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {state.appliedTipIds.length} applied
            </span>
          </div>

          <ul className="space-y-3">
            {tips.map((tip) => {
              const applied = state.appliedTipIds.includes(tip.id);
              return (
                <li
                  key={tip.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{tip.tag}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                        ~{formatMoney(tip.potentialMonthlySaving, cur, { compact: true })}/mo potential
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {tip.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {tip.body}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleAppliedTip(tip.id)}
                    className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold shrink-0 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      applied
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {applied && <Check size={14} />}
                    {applied ? 'Applied' : 'Apply Tip'}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
};
