import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, PiggyBank, RotateCcw } from 'lucide-react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/categories';
import type {
  AppDataState,
  ExpenseCategoryId,
  MonthlySummary,
} from '../types/finance';
import {
  calculateMonthlySummary,
  convertAmount,
  formatMoney,
  formatMonthLabel,
  getAvailableMonths,
} from '../utils/finance';

interface AnalyticsPageProps {
  state: AppDataState;
  activeMonth: string;
  currentMonthKey: string;
  currentDayOfMonth: number;
  summary: MonthlySummary;
  onSelectMonth: (monthKey: string) => void;
  onNavigateToBudgets?: () => void;
}

interface MiniSparklineProps {
  values: number[];
  stroke: string;
  fillId: string;
  label: string;
}

const MiniSparkline: React.FC<MiniSparklineProps> = ({ values, stroke, fillId, label }) => {
  const safeValues = values.length >= 2 ? values : [values[0] ?? 0, values[0] ?? 0];
  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const span = Math.max(1, max - min);
  const w = 96;
  const h = 40;
  const padX = 5;
  const padY = 6;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;

  const pts = safeValues.map((val, idx) => {
    const x = padX + (idx / Math.max(1, safeValues.length - 1)) * plotW;
    const y = padY + plotH - ((val - min) / span) * plotH;
    return { x, y };
  });

  const line = `M ${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')}`;
  const last = pts[pts.length - 1];
  const area = `${line} L ${last.x.toFixed(1)},${h - 2} L ${padX},${h - 2} Z`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-24 h-10 shrink-0 overflow-visible"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.34" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${fillId})`} />
      <path
        d={line}
        fill="none"
        stroke={stroke}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="4.5" fill={stroke} stroke="#141824" strokeWidth="2" />
    </svg>
  );
};

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({
  state,
  activeMonth,
  currentMonthKey,
  currentDayOfMonth,
  summary,
  onSelectMonth,
  onNavigateToBudgets,
}) => {
  const cur = state.primaryCurrency;
  const fx = state.fxRatesToEur;
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ExpenseCategoryId | null>(null);
  const [hoveredCategory, setHoveredCategory] = useState<ExpenseCategoryId | null>(null);

  const monthsHistory = useMemo(() => {
    const keys = getAvailableMonths(state.transactions, activeMonth)
      .slice(0, 6)
      .reverse();
    return keys.map((k) => calculateMonthlySummary(state.transactions, k, cur, fx));
  }, [state.transactions, activeMonth, cur, fx]);

  const activeIdx = monthsHistory.findIndex((m) => m.monthKey === activeMonth);
  const prevMonthSummary = activeIdx > 0 ? monthsHistory[activeIdx - 1] : null;

  const savedDelta = prevMonthSummary ? summary.netSaved - prevMonthSummary.netSaved : null;
  const incomeDelta = prevMonthSummary ? summary.income - prevMonthSummary.income : null;
  const expenseDelta = prevMonthSummary ? summary.expenses - prevMonthSummary.expenses : null;

  const totalBudgetSum = useMemo(() => {
    return EXPENSE_CATEGORIES.reduce((acc, cat) => {
      const b = state.budgets[cat.id];
      return acc + (b ? convertAmount(b.monthlyLimit, b.currency, cur, fx) : 0);
    }, 0);
  }, [state.budgets, cur, fx]);

  const expenseBreakdown = useMemo(() => {
    return EXPENSE_CATEGORIES.map((cat) => {
      const spent = summary.expenseByCategory[cat.id] || 0;
      const b = state.budgets[cat.id];
      const limit = b ? convertAmount(b.monthlyLimit, b.currency, cur, fx) : 0;
      const pctOfTotal = summary.expenses > 0 ? (spent / summary.expenses) * 100 : 0;
      const budgetPct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      return { cat, spent, limit, pctOfTotal, budgetPct };
    })
      .filter((item) => item.spent > 0)
      .sort((a, b) => b.spent - a.spent);
  }, [summary, state.budgets, cur, fx]);

  const incomeBreakdown = useMemo(() => {
    return INCOME_CATEGORIES.map((cat) => {
      const earned = summary.incomeByCategory[cat.id] || 0;
      const pctOfTotal = summary.income > 0 ? (earned / summary.income) * 100 : 0;
      return { cat, earned, pctOfTotal };
    })
      .filter((item) => item.earned > 0)
      .sort((a, b) => b.earned - a.earned);
  }, [summary]);

  const maxBarVal = Math.max(
    1,
    ...monthsHistory.flatMap((m) => [m.income, m.expenses])
  );

  // Donut segments with thick rounded caps
  const donutRadius = 58;
  const donutCirc = 2 * Math.PI * donutRadius;
  const capGap = expenseBreakdown.length > 1 ? 8 : 0;
  let accumulatedOffset = 0;
  const donutSegments = expenseBreakdown.map((item) => {
    const rawLen = (item.pctOfTotal / 100) * donutCirc;
    const dashLen = Math.max(2, rawLen - capGap);
    const offset = accumulatedOffset + (capGap > 0 ? capGap / 2 : 0);
    accumulatedOffset += rawLen;
    return { ...item, dashLen, offset };
  });

  const focusedCategoryId = hoveredCategory || selectedCategory;
  const activeDonutItem =
    expenseBreakdown.find((e) => e.cat.id === focusedCategoryId) || null;

  // Daily cumulative spending curve SVG
  const daysCount = summary.dailySpend.length || 30;
  const visibleDaysCount =
    activeMonth === currentMonthKey
      ? Math.min(daysCount, Math.max(1, currentDayOfMonth))
      : daysCount;
  const visibleDailySpend = summary.dailySpend.slice(0, visibleDaysCount);

  const maxCum = Math.max(
    totalBudgetSum || 1,
    visibleDailySpend[visibleDailySpend.length - 1]?.cumulative || 1
  );
  const svgW = 540;
  const svgH = 190;
  const padX = 14;
  const padY = 16;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;

  const curveCoords = visibleDailySpend.map((d, idx) => {
    const x = padX + (idx / Math.max(1, daysCount - 1)) * plotW;
    const y = padY + plotH - (d.cumulative / maxCum) * plotH;
    return { x, y };
  });
  const curvePoints = curveCoords.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
  const lastCoord = curveCoords[curveCoords.length - 1];
  const areaPath =
    curvePoints.length > 0 && lastCoord
      ? `M ${padX},${padY + plotH} L ${curvePoints.join(' L ')} L ${lastCoord.x.toFixed(1)},${padY + plotH} Z`
      : '';
  const linePath = curvePoints.length > 0 ? `M ${curvePoints.join(' L ')}` : '';
  const idealEndY = padY + plotH - (totalBudgetSum / maxCum) * plotH;

  const focusedSummary =
    monthsHistory.find((m) => m.monthKey === (hoveredMonth || activeMonth)) || summary;

  const budgetUsedPct =
    totalBudgetSum > 0 ? Math.round((summary.expenses / totalBudgetSum) * 100) : 0;
  const budgetRemaining = Math.max(0, totalBudgetSum - summary.expenses);
  const extraInflows =
    (summary.incomeByCategory.vinted || 0) +
    (summary.incomeByCategory.freelance || 0) +
    (summary.incomeByCategory.refunds || 0);

  const idealToDate =
    totalBudgetSum > 0 ? (totalBudgetSum / Math.max(1, daysCount)) * visibleDaysCount : 0;
  const isPaceAhead = summary.expenses > idealToDate * 1.1 && summary.expenses > 0;

  return (
    <div className="space-y-6">
      {/* Row 1: Neo-Brutalist Summary Cards */}
      <section aria-label="Monthly Financial Summary" className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Total Saved */}
        <div className="bento-shadow bento-press rounded-3xl bg-[#A7F3D0] dark:bg-emerald-950/90 border-2 border-[#141824] dark:border-emerald-400/50 p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#00C853] text-[#141824] border-2 border-[#141824] neo-shadow-sm flex items-center justify-center shrink-0">
                <PiggyBank size={20} strokeWidth={2.5} />
              </div>
              <h2 className="text-sm font-extrabold text-[#141824] dark:text-emerald-100">
                Total Saved
              </h2>
            </div>
            <span className="sticker-badge -rotate-2 px-2.5 py-0.5 rounded-full bg-[#FDE047] text-[#141824] text-[11px] font-extrabold whitespace-nowrap">
              {formatMonthLabel(activeMonth)}
            </span>
          </div>

          <div className="mt-4 flex items-end justify-between gap-3">
            <p
              data-testid="analytics-total-saved"
              className={`text-3xl sm:text-[34px] leading-none font-extrabold font-mono-num ${
                summary.netSaved >= 0
                  ? 'text-[#141824] dark:text-white'
                  : 'text-rose-800 dark:text-rose-300'
              }`}
            >
              {formatMoney(summary.netSaved, cur, { signed: summary.netSaved > 0 })}
            </p>
            <MiniSparkline
              values={monthsHistory.map((m) => m.netSaved)}
              stroke="#047857"
              fillId="sparkSaved"
              label="Monthly savings trend"
            />
          </div>

          <div className="mt-4 pt-3 border-t-2 border-[#141824]/15 dark:border-emerald-400/20 flex flex-wrap items-center gap-2">
            <span className="sticker-badge px-2.5 py-0.5 rounded-full bg-[#00C853] text-[#141824] text-[11px] font-mono-num font-extrabold">
              {summary.savingsRatePct}% savings rate
            </span>
            {savedDelta !== null && (
              <span className="sticker-badge px-2.5 py-0.5 rounded-full bg-white dark:bg-emerald-900 text-[11px] font-mono-num font-bold text-[#141824] dark:text-emerald-100">
                {savedDelta >= 0 ? '+' : ''}
                {formatMoney(savedDelta, cur, { compact: true })} vs prev
              </span>
            )}
          </div>
        </div>

        {/* Card 2: Monthly Income */}
        <div className="bento-shadow bento-press rounded-3xl bg-[#C7D2FE] dark:bg-indigo-950/90 border-2 border-[#141824] dark:border-indigo-400/50 p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#4F46E5] text-white border-2 border-[#141824] neo-shadow-sm flex items-center justify-center shrink-0">
                <ArrowUpRight size={20} strokeWidth={2.5} />
              </div>
              <h2 className="text-sm font-extrabold text-[#141824] dark:text-indigo-100">
                Monthly Income
              </h2>
            </div>
            <span className="sticker-badge rotate-1 px-2.5 py-0.5 rounded-full bg-[#67E8F9] text-[#141824] text-[11px] font-extrabold whitespace-nowrap">
              {incomeBreakdown.length} streams
            </span>
          </div>

          <div className="mt-4 flex items-end justify-between gap-3">
            <p
              data-testid="analytics-monthly-income"
              className="text-3xl sm:text-[34px] leading-none font-extrabold font-mono-num text-[#141824] dark:text-white"
            >
              {formatMoney(summary.income, cur)}
            </p>
            <MiniSparkline
              values={monthsHistory.map((m) => m.income)}
              stroke="#3730A3"
              fillId="sparkIncome"
              label="Monthly income trend"
            />
          </div>

          <div className="mt-4 pt-3 border-t-2 border-[#141824]/15 dark:border-indigo-400/20 flex flex-wrap items-center gap-2">
            <span className="sticker-badge px-2.5 py-0.5 rounded-full bg-[#4F46E5] text-white text-[11px] font-mono-num font-extrabold">
              +{formatMoney(extraInflows, cur, { compact: true })} side inflows
            </span>
            {incomeDelta !== null && (
              <span className="sticker-badge px-2.5 py-0.5 rounded-full bg-white dark:bg-indigo-900 text-[11px] font-mono-num font-bold text-[#141824] dark:text-indigo-100">
                {incomeDelta >= 0 ? '+' : ''}
                {formatMoney(incomeDelta, cur, { compact: true })} vs prev
              </span>
            )}
          </div>
        </div>

        {/* Card 3: Total Expenses */}
        <div className="bento-shadow bento-press rounded-3xl bg-[#FED7AA] dark:bg-rose-950/85 border-2 border-[#141824] dark:border-rose-400/50 p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#FF5A36] text-white border-2 border-[#141824] neo-shadow-sm flex items-center justify-center shrink-0">
                <ArrowDownRight size={20} strokeWidth={2.5} />
              </div>
              <h2 className="text-sm font-extrabold text-[#141824] dark:text-rose-100">
                Total Expenses
              </h2>
            </div>
            <span className="sticker-badge -rotate-1 px-2.5 py-0.5 rounded-full bg-white text-[#141824] text-[11px] font-mono-num font-extrabold whitespace-nowrap">
              {formatMoney(totalBudgetSum, cur, { compact: true })} cap
            </span>
          </div>

          <div className="mt-4 flex items-end justify-between gap-3">
            <p
              data-testid="analytics-total-expenses"
              className="text-3xl sm:text-[34px] leading-none font-extrabold font-mono-num text-[#141824] dark:text-white"
            >
              {formatMoney(summary.expenses, cur)}
            </p>
            <MiniSparkline
              values={monthsHistory.map((m) => m.expenses)}
              stroke="#C2410C"
              fillId="sparkExpense"
              label="Monthly spending trend"
            />
          </div>

          <div className="mt-4 pt-3 border-t-2 border-[#141824]/15 dark:border-rose-400/20 flex flex-wrap items-center gap-2">
            <span
              className={`sticker-badge px-2.5 py-0.5 rounded-full text-[11px] font-mono-num font-extrabold ${
                budgetUsedPct >= 100
                  ? 'bg-[#FF3B5C] text-white'
                  : budgetUsedPct >= 80
                    ? 'bg-[#FDE047] text-[#141824]'
                    : 'bg-[#FF5A36] text-white'
              }`}
            >
              {budgetUsedPct}% of budget
            </span>
            <span className="sticker-badge px-2.5 py-0.5 rounded-full bg-white dark:bg-rose-900 text-[11px] font-mono-num font-bold text-[#141824] dark:text-rose-100">
              {expenseDelta !== null
                ? `${expenseDelta >= 0 ? '+' : ''}${formatMoney(expenseDelta, cur, { compact: true })} vs prev`
                : `${formatMoney(budgetRemaining, cur, { compact: true })} left`}
            </span>
          </div>
        </div>
      </section>

      {/* Row 2: Spending Categories Thick Rounded Donut + Income vs Expenditure Column Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive Spending Categories Donut Graph */}
        <section
          aria-label="Spending by Category"
          className="lg:col-span-6 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6 flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-3 mb-5">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-lg font-extrabold text-[#141824] dark:text-white">
                  Spending Categories
                </h2>
                <span className="sticker-badge -rotate-2 px-2.5 py-0.5 rounded-full bg-[#FDE047] text-[#141824] text-[11px] font-extrabold">
                  {expenseBreakdown.length} active
                </span>
              </div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1">
                Hover or tap any slice to inspect category budget usage
              </p>
            </div>
            {selectedCategory && (
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                className="bento-press sticker-badge px-3 py-1 rounded-full bg-[#A5F3FC] text-[#141824] text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw size={12} />
                Reset
              </button>
            )}
          </div>

          {expenseBreakdown.length === 0 ? (
            <p className="py-12 text-sm text-slate-500 dark:text-slate-400 text-center">
              No expenses recorded for {formatMonthLabel(activeMonth)}.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-5 flex justify-center">
                <div className="relative w-46 h-46 flex items-center justify-center">
                  <svg
                    viewBox="0 0 160 160"
                    className="w-46 h-46 -rotate-90 overflow-visible"
                    role="img"
                    aria-label="Interactive spending categories donut chart"
                  >
                    <circle
                      cx="80"
                      cy="80"
                      r={donutRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="22"
                      className="text-amber-100 dark:text-slate-800"
                    />
                    {donutSegments.map((seg) => {
                      const isActive = focusedCategoryId === seg.cat.id;
                      const dimmed = focusedCategoryId !== null && !isActive;
                      return (
                        <circle
                          key={seg.cat.id}
                          cx="80"
                          cy="80"
                          r={donutRadius}
                          fill="none"
                          stroke={seg.cat.color}
                          strokeWidth={isActive ? 27 : 22}
                          strokeLinecap="round"
                          opacity={dimmed ? 0.3 : 1}
                          strokeDasharray={`${seg.dashLen} ${donutCirc - seg.dashLen}`}
                          strokeDashoffset={-seg.offset}
                          style={{
                            transform: isActive ? 'scale(1.04)' : 'scale(1)',
                            transformOrigin: '80px 80px',
                          }}
                          className="cursor-pointer transition-all duration-200 ease-out"
                          onMouseEnter={() => setHoveredCategory(seg.cat.id)}
                          onMouseLeave={() => setHoveredCategory(null)}
                          onClick={() =>
                            setSelectedCategory((prev) =>
                              prev === seg.cat.id ? null : seg.cat.id
                            )
                          }
                        />
                      );
                    })}
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-24 h-24 rounded-full bg-[#FFF8E7] dark:bg-slate-900 border-2 border-[#141824] dark:border-slate-400/50 neo-shadow-sm flex flex-col items-center justify-center text-center px-2">
                      <div className="flex items-center gap-1 max-w-full">
                        {activeDonutItem && (
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-[#141824] shrink-0"
                            style={{ backgroundColor: activeDonutItem.cat.color }}
                          />
                        )}
                        <span className="text-[10px] font-extrabold text-[#141824] dark:text-slate-200 truncate">
                          {activeDonutItem ? activeDonutItem.cat.shortLabel : 'Total Spent'}
                        </span>
                      </div>
                      <span className="text-base font-extrabold font-mono-num text-[#141824] dark:text-white leading-tight">
                        {formatMoney(
                          activeDonutItem ? activeDonutItem.spent : summary.expenses,
                          cur,
                          { compact: true }
                        )}
                      </span>
                      <span className="mt-0.5 px-1.5 py-0.5 rounded-full bg-[#FDE047] border border-[#141824] text-[9px] font-mono-num font-extrabold text-[#141824]">
                        {activeDonutItem
                          ? `${activeDonutItem.pctOfTotal.toFixed(0)}% spend`
                          : `${budgetUsedPct}% cap`}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <ul className="sm:col-span-7 space-y-1.5">
                {expenseBreakdown.map((item) => {
                  const isActive = focusedCategoryId === item.cat.id;
                  const isSelected = selectedCategory === item.cat.id;
                  const thresholdBadge =
                    item.budgetPct >= 100
                      ? {
                          label: '100%',
                          cls: 'bg-[#FF3B5C] text-white',
                        }
                      : item.budgetPct >= state.alertSettings.warningThresholdPct
                        ? {
                            label: `${item.budgetPct}%`,
                            cls: 'bg-[#FDE047] text-[#141824]',
                          }
                        : null;

                  return (
                    <li key={item.cat.id}>
                      <button
                        type="button"
                        onMouseEnter={() => setHoveredCategory(item.cat.id)}
                        onMouseLeave={() => setHoveredCategory(null)}
                        onClick={() =>
                          setSelectedCategory((prev) =>
                            prev === item.cat.id ? null : item.cat.id
                          )
                        }
                        aria-pressed={isSelected}
                        className={`bento-press w-full px-2.5 py-2 rounded-2xl flex items-center justify-between gap-2 text-left transition-all duration-150 ${
                          isActive
                            ? 'bg-[#FEF08A] dark:bg-slate-800 border-2 border-[#141824] dark:border-amber-300 neo-shadow-sm'
                            : 'border-2 border-transparent hover:border-[#141824]/30 hover:bg-[#FFF8E7] dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 border-2 border-[#141824]"
                            style={{ backgroundColor: item.cat.color }}
                          />
                          <span className="text-xs font-extrabold text-[#141824] dark:text-slate-100 truncate">
                            {item.cat.label}
                          </span>
                          {thresholdBadge && (
                            <span
                              className={`sticker-badge px-1.5 py-0.5 rounded-full text-[10px] font-mono-num font-extrabold shrink-0 ${thresholdBadge.cls}`}
                            >
                              {thresholdBadge.label}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 font-mono-num text-xs">
                          <span className="px-1.5 py-0.5 rounded-full bg-[#FFF8E7] dark:bg-slate-800 border border-[#141824]/30 text-[#141824] dark:text-slate-200 text-[10px] font-bold">
                            {item.pctOfTotal.toFixed(0)}%
                          </span>
                          <span className="font-extrabold text-[#141824] dark:text-white">
                            {formatMoney(item.spent, cur)}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {activeDonutItem && (
            <div className="mt-4 pt-4 border-t-2 border-[#141824]/15 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 flex-wrap text-[#141824] dark:text-slate-200">
                <strong className="font-extrabold">{activeDonutItem.cat.label}:</strong>
                <span className="font-semibold">
                  {formatMoney(activeDonutItem.spent, cur)} of{' '}
                  {formatMoney(activeDonutItem.limit, cur)} budget
                </span>
                <span
                  className={`sticker-badge px-2 py-0.5 rounded-full font-mono-num font-extrabold text-[11px] ${
                    activeDonutItem.budgetPct >= 100
                      ? 'bg-[#FF3B5C] text-white'
                      : activeDonutItem.budgetPct >= 80
                        ? 'bg-[#FDE047] text-[#141824]'
                        : 'bg-[#A7F3D0] text-[#141824]'
                  }`}
                >
                  {activeDonutItem.budgetPct}% used
                </span>
              </div>
              {onNavigateToBudgets && (
                <button
                  type="button"
                  onClick={onNavigateToBudgets}
                  className="font-extrabold text-[#4F46E5] dark:text-indigo-400 underline underline-offset-2"
                >
                  Adjust Budget Limit
                </button>
              )}
            </div>
          )}
        </section>

        {/* Interactive Monthly Income vs Expenditure Bar Graph */}
        <section
          aria-label="Monthly Income vs Expenditure History"
          className="lg:col-span-6 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6 flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
            <div>
              <h2 className="text-lg font-extrabold text-[#141824] dark:text-white">
                Income vs Expenditure History
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 flex items-center gap-1.5 flex-wrap">
                <span className="font-extrabold text-[#141824] dark:text-slate-200">
                  {formatMonthLabel(focusedSummary.monthKey)}:
                </span>
                <span className="sticker-badge px-2 py-0.5 rounded-full bg-[#C7D2FE] text-[#141824] font-mono-num font-extrabold">
                  In {formatMoney(focusedSummary.income, cur, { compact: true })}
                </span>
                <span className="sticker-badge px-2 py-0.5 rounded-full bg-[#FED7AA] text-[#141824] font-mono-num font-extrabold">
                  Out {formatMoney(focusedSummary.expenses, cur, { compact: true })}
                </span>
                <span className="sticker-badge px-2 py-0.5 rounded-full bg-[#A7F3D0] text-[#141824] font-mono-num font-extrabold">
                  Saved {formatMoney(focusedSummary.netSaved, cur, { compact: true })}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-extrabold text-[#141824] dark:text-slate-200 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-md bg-[#4F46E5] border-2 border-[#141824] inline-block" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-md bg-[#FF5A36] border-2 border-[#141824] inline-block" />
                Expenses
              </span>
            </div>
          </div>

          <div className="relative h-60 flex items-end justify-around gap-3 pt-6 border-b-2 border-[#141824] dark:border-slate-700 pb-3">
            {/* Subtle horizontal reference lines */}
            <div className="absolute inset-x-0 top-10 bottom-12 flex flex-col justify-between pointer-events-none">
              <div className="border-t-2 border-dashed border-[#141824]/10 dark:border-slate-800" />
              <div className="border-t-2 border-dashed border-[#141824]/10 dark:border-slate-800" />
              <div className="border-t-2 border-dashed border-[#141824]/10 dark:border-slate-800" />
            </div>

            {monthsHistory.map((m) => {
              const incH = Math.max(14, Math.round((m.income / maxBarVal) * 164));
              const expH = Math.max(14, Math.round((m.expenses / maxBarVal) * 164));
              const isActive = m.monthKey === activeMonth;
              return (
                <button
                  key={m.monthKey}
                  type="button"
                  onClick={() => onSelectMonth(m.monthKey)}
                  onMouseEnter={() => setHoveredMonth(m.monthKey)}
                  onMouseLeave={() => setHoveredMonth(null)}
                  aria-pressed={isActive}
                  aria-label={`Inspect ${formatMonthLabel(m.monthKey)}`}
                  className={`bento-press relative z-10 flex-1 flex flex-col items-center gap-2 rounded-2xl p-2.5 transition-all duration-150 ${
                    isActive
                      ? 'bg-[#FEF08A] dark:bg-indigo-950/70 border-2 border-[#141824] dark:border-amber-300 neo-shadow-sm'
                      : 'border-2 border-transparent hover:border-[#141824]/30 hover:bg-[#FFF8E7] dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-end gap-2 h-44">
                    <div
                      className="w-5 sm:w-7 rounded-t-xl bg-[#4F46E5] border-2 border-[#141824] dark:border-white/30 neo-shadow-sm transition-all duration-300"
                      style={{ height: `${incH}px` }}
                    />
                    <div
                      className="w-5 sm:w-7 rounded-t-xl bg-[#FF5A36] border-2 border-[#141824] dark:border-white/30 neo-shadow-sm transition-all duration-300"
                      style={{ height: `${expH}px` }}
                    />
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold whitespace-nowrap ${
                      isActive
                        ? 'bg-[#141824] text-[#FDE047]'
                        : 'text-[#141824] dark:text-slate-200'
                    }`}
                  >
                    {formatMonthLabel(m.monthKey)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Row 3: Cumulative Spending Pace + Income Sources Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section
          aria-label="Daily Spending Pace"
          className="lg:col-span-7 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6 flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-3 mb-3 flex-wrap">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-lg font-extrabold text-[#141824] dark:text-white">
                  Cumulative Spending Pace
                </h2>
                <span
                  className={`sticker-badge rotate-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                    isPaceAhead
                      ? 'bg-[#FDE047] text-[#141824]'
                      : 'bg-[#A7F3D0] text-[#141824]'
                  }`}
                >
                  {isPaceAhead ? 'Ahead of pace' : 'Healthy pace'}
                </span>
              </div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1">
                {formatMonthLabel(activeMonth)} cumulative outflow vs total budget cap
              </p>
            </div>
            <span className="sticker-badge px-3 py-1 rounded-full bg-[#A5F3FC] text-[#141824] text-xs font-mono-num font-extrabold whitespace-nowrap">
              Cap: {formatMoney(totalBudgetSum, cur, { compact: true })}
            </span>
          </div>

          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-48"
              role="img"
              aria-label="Cumulative daily expenses chart"
            >
              <defs>
                <linearGradient id="spendAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00C853" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#00C853" stopOpacity="0.04" />
                </linearGradient>
              </defs>
              <line
                x1={padX}
                y1={padY + plotH}
                x2={padX + plotW}
                y2={idealEndY}
                stroke="currentColor"
                strokeDasharray="6 6"
                strokeWidth="2"
                className="text-indigo-400 dark:text-slate-600"
              />
              {areaPath && <path d={areaPath} fill="url(#spendAreaGrad)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#00A846"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {lastCoord && (
                <circle
                  cx={lastCoord.x}
                  cy={lastCoord.y}
                  r="6"
                  fill="#FDE047"
                  stroke="#141824"
                  strokeWidth="2.5"
                />
              )}
            </svg>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono-num font-bold text-[#141824]/70 dark:text-slate-400 pt-1">
            <span>Day 1</span>
            <span>Dashed line = even budget pace</span>
            <span>Day {daysCount}</span>
          </div>
        </section>

        {/* Income Sources Breakdown */}
        <section
          aria-label="Income Sources Breakdown"
          className="lg:col-span-5 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6"
        >
          <div className="flex items-center justify-between gap-2 mb-5">
            <h2 className="text-lg font-extrabold text-[#141824] dark:text-white">
              Income Sources
            </h2>
            <span className="sticker-badge -rotate-1 px-2.5 py-0.5 rounded-full bg-[#A5F3FC] text-[#141824] text-[11px] font-extrabold">
              {incomeBreakdown.length} active
            </span>
          </div>

          {incomeBreakdown.length === 0 ? (
            <p className="py-10 text-sm text-slate-500 dark:text-slate-400 text-center">
              No income recorded for {formatMonthLabel(activeMonth)}.
            </p>
          ) : (
            <div className="space-y-4">
              {incomeBreakdown.map((item) => (
                <div key={item.cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-extrabold text-[#141824] dark:text-slate-100 flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full border-2 border-[#141824] shrink-0"
                        style={{ backgroundColor: item.cat.color }}
                      />
                      {item.cat.label}
                    </span>
                    <span className="font-mono-num text-[#141824] dark:text-white font-extrabold flex items-center gap-1.5">
                      {formatMoney(item.earned, cur)}{' '}
                      <span className="px-2 py-0.5 rounded-full bg-[#FFF8E7] dark:bg-slate-800 border border-[#141824] text-[10px] font-extrabold text-[#141824] dark:text-slate-200">
                        ({item.pctOfTotal.toFixed(1)}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-4 rounded-full bg-[#FFF8E7] dark:bg-slate-800 border-2 border-[#141824] overflow-hidden">
                    <div
                      className="h-full rounded-full border-r-2 border-[#141824] transition-all duration-300"
                      style={{
                        width: `${Math.min(100, item.pctOfTotal)}%`,
                        backgroundColor: item.cat.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
