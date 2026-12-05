import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  getCategoryMeta,
  INCOME_CATEGORIES,
} from '../data/categories';
import type { AppDataState, Transaction } from '../types/finance';
import {
  convertAmount,
  formatMoney,
  formatMonthLabel,
  transactionsToCsv,
} from '../utils/finance';
import { CategoryIcon } from './CategoryIcon';

interface ActivityPageProps {
  state: AppDataState;
  activeMonth: string;
  onOpenAddModal: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
}

export const ActivityPage: React.FC<ActivityPageProps> = ({
  state,
  activeMonth,
  onOpenAddModal,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeAllMonths, setScopeAllMonths] = useState(false);

  const cur = state.primaryCurrency;
  const fx = state.fxRatesToEur;

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...state.transactions]
      .filter((tx) => {
        if (!scopeAllMonths && !tx.date.startsWith(activeMonth)) return false;
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        if (q) {
          const metaLabel = getCategoryMeta(tx.category).label.toLowerCase();
          const match =
            tx.title.toLowerCase().includes(q) ||
            metaLabel.includes(q) ||
            (tx.note || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [state.transactions, activeMonth, scopeAllMonths, typeFilter, categoryFilter, searchQuery]);

  const totals = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of filtered) {
      const val = convertAmount(tx.amount, tx.currency, cur, fx);
      if (tx.type === 'income') inc += val;
      else exp += val;
    }
    return { inc, exp };
  }, [filtered, cur, fx]);

  const handleExportCsv = () => {
    const csv = transactionsToCsv(filtered, cur, fx);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pocketmint-${scopeAllMonths ? 'all' : activeMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <section className="bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#FFF8E7] dark:bg-slate-800/80 border-2 border-[#141824] self-start">
            {(['all', 'expense', 'income'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setTypeFilter(tab);
                  setCategoryFilter('all');
                }}
                className={`bento-press min-h-[36px] px-4 rounded-xl text-xs font-extrabold capitalize transition-all whitespace-nowrap ${
                  typeFilter === tab
                    ? 'bg-[#4F46E5] text-white border-2 border-[#141824] neo-shadow-sm'
                    : 'text-[#141824] dark:text-slate-300 hover:bg-[#FEF08A]/60 dark:hover:bg-slate-700/60'
                }`}
              >
                {tab === 'all' ? 'All Activity' : tab === 'expense' ? 'Expenses' : 'Income'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setScopeAllMonths((v) => !v)}
              aria-pressed={scopeAllMonths}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                scopeAllMonths
                  ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {scopeAllMonths ? 'Showing All Months' : `Month: ${formatMonthLabel(activeMonth)}`}
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download size={14} />
              Export CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-7 relative">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <label htmlFor="activity-search" className="sr-only">
              Search transactions
            </label>
            <input
              id="activity-search"
              type="search"
              placeholder="Search merchant, Vinted, rent, note..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="sm:col-span-5">
            <label htmlFor="activity-category-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="activity-category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="all">All Categories</option>
              {typeFilter !== 'income' && (
                <optgroup label="Expenses">
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </optgroup>
              )}
              {typeFilter !== 'expense' && (
                <optgroup label="Income">
                  {INCOME_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
        </div>

        {/* Summary strip */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>{filtered.length} matching transactions</span>
          <div className="flex items-center gap-4 font-mono-num">
            <span>
              In:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                +{formatMoney(totals.inc, cur)}
              </strong>
            </span>
            <span>
              Out:{' '}
              <strong className="text-slate-900 dark:text-white">
                -{formatMoney(totals.exp, cur)}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Transaction List */}
      <section className="bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-4 sm:p-6">
        {filtered.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No transactions match your current filter.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try clearing your search or log a new income or expense entry.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              {(searchQuery || categoryFilter !== 'all' || typeFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('all');
                    setTypeFilter('all');
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Clear Filters
                </button>
              )}
              <button
                type="button"
                onClick={onOpenAddModal}
                className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus size={15} />
                Log Transaction
              </button>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((tx) => {
              const meta = getCategoryMeta(tx.category);
              const converted = convertAmount(tx.amount, tx.currency, cur, fx);
              const isIncome = tx.type === 'income';
              return (
                <li
                  key={tx.id}
                  className="py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryIcon categoryId={tx.category} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {tx.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {meta.label} · {tx.date}
                        {tx.recurring ? ' · Recurring' : ''}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right mr-1">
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

                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      aria-label={`Edit ${tx.title}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx.id)}
                      aria-label={`Delete ${tx.title}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
