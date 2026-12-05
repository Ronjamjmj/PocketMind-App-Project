import React, { useEffect, useState } from 'react';
import { X, Repeat } from 'lucide-react';
import { CURRENCY_LIST, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/categories';
import type { CategoryId, CurrencyCode, Transaction, TransactionType } from '../types/finance';

export interface TransactionDraft {
  id?: string;
  type: TransactionType;
  title: string;
  amount: string;
  currency: CurrencyCode;
  category: CategoryId;
  date: string;
  note: string;
  recurring: boolean;
}

interface TransactionModalProps {
  isOpen: boolean;
  defaultCurrency: CurrencyCode;
  defaultDate: string;
  initialDraft?: Partial<TransactionDraft> | null;
  editingTransaction?: Transaction | null;
  onClose: () => void;
  onSave: (tx: Omit<Transaction, 'id' | 'createdAt'>, existingId?: string) => void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  defaultCurrency,
  defaultDate,
  initialDraft,
  editingTransaction,
  onClose,
  onSave,
}) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [category, setCategory] = useState<CategoryId>('groceries');
  const [date, setDate] = useState(defaultDate);
  const [note, setNote] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingTransaction) {
      setType(editingTransaction.type);
      setTitle(editingTransaction.title);
      setAmount(String(editingTransaction.amount));
      setCurrency(editingTransaction.currency);
      setCategory(editingTransaction.category);
      setDate(editingTransaction.date);
      setNote(editingTransaction.note || '');
      setRecurring(Boolean(editingTransaction.recurring));
    } else if (initialDraft) {
      const nextType = initialDraft.type || 'expense';
      setType(nextType);
      setTitle(initialDraft.title || '');
      setAmount(initialDraft.amount || '');
      setCurrency(initialDraft.currency || defaultCurrency);
      setCategory(
        initialDraft.category || (nextType === 'income' ? 'salary' : 'groceries')
      );
      setDate(initialDraft.date || defaultDate);
      setNote(initialDraft.note || '');
      setRecurring(Boolean(initialDraft.recurring));
    } else {
      setType('expense');
      setTitle('');
      setAmount('');
      setCurrency(defaultCurrency);
      setCategory('groceries');
      setDate(defaultDate);
      setNote('');
      setRecurring(false);
    }
  }, [isOpen, editingTransaction, initialDraft, defaultCurrency, defaultDate]);

  if (!isOpen) return null;

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    const list = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!list.some((c) => c.id === category)) {
      setCategory(list[0].id);
    }
  };

  const applyPreset = (
    presetType: TransactionType,
    presetCategory: CategoryId,
    presetTitle: string,
    isRecurring = false
  ) => {
    setType(presetType);
    setCategory(presetCategory);
    setTitle(presetTitle);
    setRecurring(isRecurring);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const parsedAmount = Number(amount);

    if (!trimmedTitle) {
      setError('Please enter a title or merchant name.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid amount greater than 0.');
      return;
    }
    if (!date) {
      setError('Please select a date.');
      return;
    }

    onSave(
      {
        type,
        title: trimmedTitle,
        amount: Number(parsedAmount.toFixed(2)),
        currency,
        category,
        date,
        note: note.trim() || undefined,
        recurring,
      },
      editingTransaction?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 bento-shadow max-h-[92vh] flex flex-col overflow-hidden">
        {/* iOS grab handle on mobile */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[#141824]/30 dark:bg-slate-700" />
        </div>

        <div className="flex items-center justify-between px-6 py-4 bg-[#FFF8E7] dark:bg-[#141926] border-b-2 border-[#141824] dark:border-slate-800">
          <h2 id="tx-modal-title" className="text-lg font-extrabold text-[#141824] dark:text-white">
            {editingTransaction ? 'Edit Transaction' : 'Log Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction dialog"
            className="bento-press min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl border-2 border-[#141824] bg-white dark:bg-slate-800 text-[#141824] dark:text-slate-100 hover:bg-[#FEF08A] transition-colors neo-shadow-sm"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5">
          {/* Segmented Income / Expense Switch */}
          <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#FFF8E7] dark:bg-slate-800/80 border-2 border-[#141824]">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`bento-press min-h-[42px] rounded-xl text-sm font-extrabold transition-all whitespace-nowrap ${
                type === 'expense'
                  ? 'bg-[#FF5A36] text-white border-2 border-[#141824] neo-shadow-sm'
                  : 'text-[#141824] dark:text-slate-300 hover:bg-white/60'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`bento-press min-h-[42px] rounded-xl text-sm font-extrabold transition-all whitespace-nowrap ${
                type === 'income'
                  ? 'bg-[#00C853] text-[#141824] border-2 border-[#141824] neo-shadow-sm'
                  : 'text-[#141824] dark:text-slate-300 hover:bg-white/60'
              }`}
            >
              Income
            </button>
          </div>

          {/* Quick Templates */}
          {!editingTransaction && (
            <div>
              <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                Quick fill
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => applyPreset('income', 'vinted', 'Vinted Sale', false)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-950/60 hover:text-teal-700 dark:hover:text-teal-300 transition-colors whitespace-nowrap"
                >
                  Vinted Sale
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('income', 'refunds', 'Order Refund', false)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-950/60 hover:text-teal-700 dark:hover:text-teal-300 transition-colors whitespace-nowrap"
                >
                  Refund
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('income', 'salary', 'Monthly Salary', true)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-950/60 hover:text-teal-700 dark:hover:text-teal-300 transition-colors whitespace-nowrap"
                >
                  Job Salary
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('expense', 'groceries', 'Weekly Groceries', false)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-950/60 hover:text-teal-700 dark:hover:text-teal-300 transition-colors whitespace-nowrap"
                >
                  Groceries
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('expense', 'rent', 'Apartment Rent', true)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-950/60 hover:text-teal-700 dark:hover:text-teal-300 transition-colors whitespace-nowrap"
                >
                  Monthly Rent
                </button>
              </div>
            </div>
          )}

          {/* Amount + Currency */}
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-7">
              <label
                htmlFor="tx-amount"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Amount
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-lg font-mono-num font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div className="col-span-5">
              <label
                htmlFor="tx-currency"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Currency
              </label>
              <select
                id="tx-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full min-h-[46px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {CURRENCY_LIST.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code} ({cur.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Title */}
          <div>
            <label
              htmlFor="tx-title"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Description / Source
            </label>
            <input
              id="tx-title"
              type="text"
              placeholder={
                type === 'income'
                  ? 'e.g. Vinted Denim Jacket or Salary'
                  : 'e.g. Trader Joe’s Groceries or Monthly Rent'
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {/* Category & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="tx-category"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Category
              </label>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryId)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="tx-date"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {/* Note & Recurring */}
          <div className="space-y-3">
            <div>
              <label
                htmlFor="tx-note"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Note (optional)
              </label>
              <input
                id="tx-note"
                type="text"
                placeholder="Any extra context..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <label className="flex items-center gap-3 min-h-[44px] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={recurring}
                onChange={(e) => setRecurring(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <span className="flex items-center gap-1.5 text-sm text-slate-700 dark:text-slate-300">
                <Repeat size={15} className="text-slate-400" />
                Recurring monthly item
              </span>
            </label>
          </div>

          {error && (
            <p
              role="alert"
              className="text-sm font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-4 py-2.5 rounded-xl"
            >
              {error}
            </p>
          )}

          <div className="flex items-center gap-3 pt-2 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="bento-press flex-1 min-h-[46px] px-4 rounded-2xl border-2 border-[#141824] bg-white dark:bg-slate-800 text-sm font-extrabold text-[#141824] dark:text-slate-200 hover:bg-[#FFF8E7] transition-colors neo-shadow-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bento-press flex-1 min-h-[46px] px-4 rounded-2xl bg-[#FDE047] hover:bg-[#FACC15] border-2 border-[#141824] text-[#141824] text-sm font-extrabold neo-shadow-sm transition-all"
            >
              {editingTransaction ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
