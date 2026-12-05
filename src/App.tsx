/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  LayoutGrid,
  ListOrdered,
  LogIn,
  LogOut,
  Moon,
  PiggyBank,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { ActivityPage } from './components/ActivityPage';
import { AnalyticsPage } from './components/AnalyticsPage';
import { BackupSettingsPage } from './components/BackupSettingsPage';
import { BudgetsPage } from './components/BudgetsPage';
import { NotificationPanel } from './components/NotificationPanel';
import { OverviewPage } from './components/OverviewPage';
import { TransactionModal, type TransactionDraft } from './components/TransactionModal';
import {
  createInitialAppState,
  CURRENCY_LIST,
  DEFAULT_FX_RATES,
} from './data/categories';
import { auth, googleAuthProvider } from './lib/firebase';
import type {
  AppDataState,
  BudgetNotificationItem,
  CurrencyCode,
  ExpenseCategoryId,
  LocalBackupSnapshot,
  Transaction,
} from './types/finance';
import { apiClient } from './utils/apiClient';
import {
  calculateMonthlySummary,
  convertAmount,
  evaluateBudgetAlerts,
  formatMonthLabel,
  generateSavingTips,
  getAvailableMonths,
  getDaysInMonth,
} from './utils/finance';
import {
  evaluateThresholdNotifications,
  reconcileNotifications,
} from './utils/notifications';
import {
  loadAppState,
  loadSnapshots,
  saveAppState,
  saveSnapshots,
} from './utils/storage';

type TabId = 'analytics' | 'overview' | 'activity' | 'budgets' | 'backup';

const NAV_ITEMS: { id: TabId; label: string; mobileLabel: string; pageTitle: string }[] = [
  { id: 'analytics', label: 'Analytics', mobileLabel: 'Analytics', pageTitle: 'Monthly Analytics' },
  { id: 'overview', label: 'Overview', mobileLabel: 'Home', pageTitle: 'Overview' },
  { id: 'activity', label: 'Activity', mobileLabel: 'Activity', pageTitle: 'Activity Ledger' },
  { id: 'budgets', label: 'Budgets & Tips', mobileLabel: 'Budgets', pageTitle: 'Budgets & Saving Tips' },
  { id: 'backup', label: 'Backup & FX', mobileLabel: 'Backup', pageTitle: 'Backup & Settings' },
];

export default function App() {
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const currentMonthKey = todayStr.slice(0, 7);

  const [state, setState] = useState<AppDataState>(() => loadAppState());
  const [snapshots, setSnapshots] = useState<LocalBackupSnapshot[]>(() => loadSnapshots());
  const [activeTab, setActiveTab] = useState<TabId>('analytics');
  const [activeMonth, setActiveMonth] = useState<string>(currentMonthKey);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Firebase Auth state (token kept strictly in memory via user.getIdToken())
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [bannerToast, setBannerToast] = useState<BudgetNotificationItem | null>(null);
  const [notifPanelOpen, setNotifPanelOpen] = useState(false);

  // Transaction Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [modalDraft, setModalDraft] = useState<Partial<TransactionDraft> | null>(null);

  const hasMountedNotifMonitor = useRef(false);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    saveSnapshots(snapshots);
  }, [snapshots]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
  }, [state.theme]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const getToken = useCallback(async () => {
    if (!authUser) return null;
    return authUser.getIdToken();
  }, [authUser]);

  // Subscribe to Firebase Auth changes & bootstrap user workspace
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          setAuthLoading(true);
          const token = await user.getIdToken();
          const remoteState = await apiClient.bootstrap(token);
          setState(remoteState);
        } catch (err) {
          console.error('Workspace sync failed:', err);
        } finally {
          setAuthLoading(false);
        }
      }
    });
    return () => unsub();
  }, []);

  const availableMonths = useMemo(
    () => getAvailableMonths(state.transactions, currentMonthKey),
    [state.transactions, currentMonthKey]
  );

  const summary = useMemo(
    () =>
      calculateMonthlySummary(
        state.transactions,
        activeMonth,
        state.primaryCurrency,
        state.fxRatesToEur
      ),
    [state.transactions, activeMonth, state.primaryCurrency, state.fxRatesToEur]
  );

  const referenceDay =
    activeMonth === currentMonthKey
      ? Math.max(1, Number(todayStr.slice(8, 10)))
      : getDaysInMonth(activeMonth);

  const alerts = useMemo(
    () =>
      evaluateBudgetAlerts(
        summary.expenseByCategory,
        state.budgets,
        state.alertSettings,
        state.primaryCurrency,
        state.fxRatesToEur,
        referenceDay,
        getDaysInMonth(activeMonth)
      ),
    [
      summary.expenseByCategory,
      state.budgets,
      state.alertSettings,
      state.primaryCurrency,
      state.fxRatesToEur,
      referenceDay,
      activeMonth,
    ]
  );

  // 80% and 100% Budget Threshold Notification Service
  useEffect(() => {
    const evaluated = evaluateThresholdNotifications(
      summary.expenseByCategory,
      state.budgets,
      activeMonth,
      state.primaryCurrency,
      state.fxRatesToEur
    );

    const { nextNotifications, newlyTriggered } = reconcileNotifications(
      state.notifications,
      evaluated
    );

    const changed =
      nextNotifications.length !== state.notifications.length ||
      nextNotifications.some((n, i) => {
        const prev = state.notifications[i];
        return (
          !prev ||
          prev.id !== n.id ||
          prev.utilizationPct !== n.utilizationPct ||
          prev.isRead !== n.isRead
        );
      });

    if (changed) {
      setState((prev) => ({ ...prev, notifications: nextNotifications }));
      if (hasMountedNotifMonitor.current && newlyTriggered.length > 0) {
        setBannerToast(newlyTriggered[0]);
      }
      if (authUser && evaluated.length > 0) {
        authUser
          .getIdToken()
          .then((token) => apiClient.syncNotifications(token, evaluated))
          .catch(() => {});
      }
    }
    hasMountedNotifMonitor.current = true;
  }, [
    summary.expenseByCategory,
    state.budgets,
    activeMonth,
    state.primaryCurrency,
    state.fxRatesToEur,
    state.notifications,
    authUser,
  ]);

  const unreadNotificationsCount = useMemo(
    () => state.notifications.filter((n) => !n.isRead).length,
    [state.notifications]
  );

  const tips = useMemo(
    () =>
      generateSavingTips(
        summary,
        state.budgets,
        state.primaryCurrency,
        state.fxRatesToEur,
        state.appliedTipIds
      ),
    [
      summary,
      state.budgets,
      state.primaryCurrency,
      state.fxRatesToEur,
      state.appliedTipIds,
    ]
  );

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      console.error('Sign-in failed:', err);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Sign-out failed:', err);
    }
  };

  const handleOpenAddModal = (preset?: Partial<TransactionDraft>) => {
    setEditingTx(null);
    setModalDraft(preset || null);
    setModalOpen(true);
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setModalDraft(null);
    setModalOpen(true);
  };

  const handleSaveTransaction = async (
    txData: Omit<Transaction, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    let createdTx: Transaction | null = null;
    setState((prev) => {
      if (existingId) {
        return {
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === existingId ? { ...t, ...txData } : t
          ),
        };
      }
      const newTx: Transaction = {
        ...txData,
        id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
      };
      createdTx = newTx;
      return {
        ...prev,
        transactions: [newTx, ...prev.transactions],
      };
    });
    const txMonth = txData.date.slice(0, 7);
    if (txMonth) setActiveMonth(txMonth);

    const token = await getToken();
    if (token) {
      if (existingId) {
        apiClient.updateTransaction(token, existingId, txData).catch(() => {});
      } else if (createdTx) {
        apiClient.createTransaction(token, createdTx).catch(() => {});
      }
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
    const token = await getToken();
    if (token) {
      apiClient.deleteTransaction(token, id).catch(() => {});
    }
  };

  const handleToggleNoSpendDay = async (dateStr: string) => {
    let nextPrefs: {
      fxRatesToEur: Record<CurrencyCode, number>;
      noSpendDays: string[];
      appliedTipIds: string[];
    } | null = null;

    setState((prev) => {
      const exists = prev.noSpendDays.includes(dateStr);
      const nextDays = exists
        ? prev.noSpendDays.filter((d) => d !== dateStr)
        : [...prev.noSpendDays, dateStr];
      nextPrefs = {
        fxRatesToEur: prev.fxRatesToEur,
        noSpendDays: nextDays,
        appliedTipIds: prev.appliedTipIds,
      };
      return {
        ...prev,
        noSpendDays: nextDays,
      };
    });

    const token = await getToken();
    if (token && nextPrefs) {
      apiClient.updatePreferences(token, nextPrefs).catch(() => {});
    }
  };

  const handleBoostGoal = async (goalId: string, amountInDisplayCurrency: number) => {
    let updatedSavedAmount: number | null = null;
    setState((prev) => ({
      ...prev,
      savingsGoals: prev.savingsGoals.map((g) => {
        if (g.id !== goalId) return g;
        const deltaInGoalCur = convertAmount(
          amountInDisplayCurrency,
          prev.primaryCurrency,
          g.currency,
          prev.fxRatesToEur
        );
        const nextSaved = Number((g.savedAmount + deltaInGoalCur).toFixed(2));
        updatedSavedAmount = nextSaved;
        return {
          ...g,
          savedAmount: nextSaved,
        };
      }),
    }));

    const token = await getToken();
    if (token && updatedSavedAmount !== null) {
      apiClient.updateGoalSaved(token, goalId, updatedSavedAmount).catch(() => {});
    }
  };

  const handleAddGoal = async (name: string, targetAmount: number) => {
    const newGoal = {
      id: `goal-${Date.now()}`,
      name,
      targetAmount,
      savedAmount: 0,
      currency: state.primaryCurrency,
    };
    setState((prev) => ({
      ...prev,
      savingsGoals: [...prev.savingsGoals, newGoal],
    }));

    const token = await getToken();
    if (token) {
      apiClient.createGoal(token, newGoal).catch(() => {});
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    setState((prev) => ({
      ...prev,
      savingsGoals: prev.savingsGoals.filter((g) => g.id !== goalId),
    }));
    const token = await getToken();
    if (token) {
      apiClient.deleteGoal(token, goalId).catch(() => {});
    }
  };

  const handleUpdateBudget = async (
    category: ExpenseCategoryId,
    limitInDisplayCurrency: number
  ) => {
    const currency = state.primaryCurrency;
    setState((prev) => ({
      ...prev,
      budgets: {
        ...prev.budgets,
        [category]: {
          monthlyLimit: limitInDisplayCurrency,
          currency: prev.primaryCurrency,
        },
      },
    }));

    const token = await getToken();
    if (token) {
      apiClient.upsertBudget(token, category, limitInDisplayCurrency, currency).catch(() => {});
    }
  };

  const handleUpdateAlertSettings = async (
    warningThresholdPct: number,
    paceAlertEnabled: boolean
  ) => {
    setState((prev) => ({
      ...prev,
      alertSettings: { warningThresholdPct, paceAlertEnabled },
    }));
    const token = await getToken();
    if (token) {
      apiClient.updateSettings(token, { warningThresholdPct, paceAlertEnabled }).catch(() => {});
    }
  };

  const handleToggleAppliedTip = async (tipId: string) => {
    let nextPrefs: {
      fxRatesToEur: Record<CurrencyCode, number>;
      noSpendDays: string[];
      appliedTipIds: string[];
    } | null = null;

    setState((prev) => {
      const exists = prev.appliedTipIds.includes(tipId);
      const nextTips = exists
        ? prev.appliedTipIds.filter((id) => id !== tipId)
        : [...prev.appliedTipIds, tipId];
      nextPrefs = {
        fxRatesToEur: prev.fxRatesToEur,
        noSpendDays: prev.noSpendDays,
        appliedTipIds: nextTips,
      };
      return {
        ...prev,
        appliedTipIds: nextTips,
      };
    });

    const token = await getToken();
    if (token && nextPrefs) {
      apiClient.updatePreferences(token, nextPrefs).catch(() => {});
    }
  };

  const handleMarkNotificationRead = async (notif: BudgetNotificationItem) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notif.id ? { ...n, isRead: true } : n
      ),
    }));
    const token = await getToken();
    if (token) {
      apiClient
        .markNotificationRead(token, {
          monthKey: notif.monthKey,
          category: notif.category,
          thresholdPct: notif.thresholdPct,
        })
        .catch(() => {});
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, isRead: true })),
    }));
    const token = await getToken();
    if (token) {
      apiClient.markNotificationRead(token, {}).catch(() => {});
    }
  };

  const handleCreateSnapshot = (label: string) => {
    const snap: LocalBackupSnapshot = {
      id: `snap-${Date.now()}`,
      createdAt: new Date().toISOString(),
      label,
      transactionCount: state.transactions.length,
      payload: state,
    };
    setSnapshots((prev) => [snap, ...prev].slice(0, 10));
  };

  const renderNavIcon = (id: TabId, size = 18) => {
    switch (id) {
      case 'analytics':
        return <BarChart3 size={size} />;
      case 'overview':
        return <LayoutGrid size={size} />;
      case 'activity':
        return <ListOrdered size={size} />;
      case 'budgets':
        return <PiggyBank size={size} />;
      case 'backup':
        return <ShieldCheck size={size} />;
    }
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#FFF8E7] dark:bg-[#0D1119] text-[#141824] dark:text-slate-100 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-[#121722] border-r-2 border-[#141824] dark:border-slate-800 px-4 py-6 justify-between z-30">
        <div className="space-y-8">
          <div className="px-2 flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#00C853] text-[#141824] border-2 border-[#141824] neo-shadow-sm flex items-center justify-center shrink-0">
              <Wallet size={20} strokeWidth={2.5} />
            </div>
            <span className="text-xl font-extrabold font-display tracking-tight text-[#141824] dark:text-white whitespace-nowrap">
              PocketMint
            </span>
          </div>

          <nav aria-label="Primary Sidebar Navigation" className="space-y-2">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`bento-press w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between text-sm font-extrabold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[#00C853] text-[#141824] border-2 border-[#141824] neo-shadow-sm'
                      : 'text-[#141824]/75 dark:text-slate-300 border-2 border-transparent hover:border-[#141824]/30 hover:bg-[#FFF8E7] dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {renderNavIcon(item.id, 18)}
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'budgets' && alerts.length > 0 && (
                    <span className="sticker-badge px-2 py-0.5 rounded-full bg-[#FDE047] text-[#141824] text-[11px] font-mono-num font-extrabold">
                      {alerts.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          {/* Account Sign-In / Sign-Out */}
          {authUser ? (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 p-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {authUser.displayName || authUser.email}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {authLoading ? 'Syncing...' : 'Cloud sync active'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className="bento-press w-full min-h-[42px] px-3 rounded-xl bg-[#141824] dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-extrabold border-2 border-[#141824] dark:border-slate-500 neo-shadow-sm flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn size={14} />
              Sign in with Google
            </button>
          )}

          <div className="flex items-center justify-between gap-2 px-1">
            <label
              htmlFor="sidebar-currency"
              className="text-xs font-extrabold text-[#141824] dark:text-slate-300"
            >
              Currency
            </label>
            <select
              id="sidebar-currency"
              value={state.primaryCurrency}
              onChange={async (e) => {
                const nextCur = e.target.value as CurrencyCode;
                setState((prev) => ({
                  ...prev,
                  primaryCurrency: nextCur,
                }));
                const token = await getToken();
                if (token) {
                  apiClient.updateSettings(token, { primaryCurrency: nextCur }).catch(() => {});
                }
              }}
              className="min-h-[36px] px-2.5 rounded-xl border-2 border-[#141824] dark:border-slate-500 bg-[#FFF8E7] dark:bg-slate-900 neo-shadow-sm text-xs font-mono-num font-extrabold text-[#141824] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00C853]"
            >
              {CURRENCY_LIST.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={async () => {
              const nextTheme = state.theme === 'light' ? 'dark' : 'light';
              setState((prev) => ({ ...prev, theme: nextTheme }));
              const token = await getToken();
              if (token) {
                apiClient.updateSettings(token, { theme: nextTheme }).catch(() => {});
              }
            }}
            className="bento-press w-full min-h-[42px] px-3 rounded-xl border-2 border-[#141824] dark:border-slate-500 bg-white dark:bg-slate-900 hover:bg-[#FEF08A] dark:hover:bg-slate-800 neo-shadow-sm text-xs font-extrabold text-[#141824] dark:text-slate-100 flex items-center justify-between transition-colors"
          >
            <span>{state.theme === 'light' ? 'Light Theme' : 'Dark Theme'}</span>
            {state.theme === 'light' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-24 lg:pb-10">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 h-[58px] lg:h-[72px] bg-[#FFF8E7]/95 dark:bg-[#0D1119]/95 backdrop-blur-md border-b-2 border-[#141824] dark:border-slate-800 px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="lg:hidden w-8 h-8 rounded-xl bg-[#00C853] text-[#141824] border-2 border-[#141824] neo-shadow-sm flex items-center justify-center shrink-0">
              <Wallet size={16} strokeWidth={2.5} />
            </div>
            <h1 className="text-base sm:text-lg lg:text-2xl font-extrabold font-display tracking-tight text-[#141824] dark:text-white truncate">
              <span className="sm:hidden">{activeNavMeta.mobileLabel}</span>
              <span className="hidden sm:inline">{activeNavMeta.pageTitle}</span>
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setNotifPanelOpen(true)}
              aria-label={`Budget notifications (${unreadNotificationsCount} unread)`}
              className="bento-press relative min-h-[38px] min-w-[38px] sm:min-h-[42px] sm:min-w-[42px] rounded-2xl border-2 border-[#141824] dark:border-slate-400/50 bg-white dark:bg-[#141926] text-[#141824] dark:text-slate-100 hover:bg-[#FEF08A] dark:hover:bg-slate-800 flex items-center justify-center transition-colors neo-shadow-sm"
            >
              <Bell size={16} strokeWidth={2.25} />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-[20px] h-[20px] px-1 rounded-full bg-[#FF3B5C] border-2 border-[#141824] text-white text-[10px] font-mono-num font-extrabold flex items-center justify-center">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <label htmlFor="header-month-select" className="sr-only">
              Select Month
            </label>
            <select
              id="header-month-select"
              value={activeMonth}
              onChange={(e) => setActiveMonth(e.target.value)}
              className="min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3.5 rounded-full border-2 border-[#141824] dark:border-slate-400/50 bg-[#A5F3FC] dark:bg-[#141926] text-xs font-extrabold text-[#141824] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 neo-shadow-sm cursor-pointer"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => handleOpenAddModal()}
              className="bento-press min-h-[38px] sm:min-h-[42px] px-3 sm:px-5 rounded-full bg-[#FDE047] hover:bg-[#FACC15] text-[#141824] border-2 border-[#141824] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1 sm:gap-1.5 neo-shadow-sm transition-all whitespace-nowrap shrink-0"
            >
              <Plus size={15} strokeWidth={2.75} />
              <span className="hidden sm:inline">Log Transaction</span>
              <span className="sm:hidden">Log</span>
            </button>
          </div>
        </header>

        {!isOnline && (
          <div
            role="status"
            className="mx-4 sm:mx-6 lg:mx-8 mt-3 rounded-2xl bg-[#FEF08A] dark:bg-amber-950/60 border-2 border-[#141824] neo-shadow-sm px-4 py-2.5 text-xs font-extrabold text-[#141824] dark:text-amber-200"
          >
            Offline Mode — All changes are saved locally.
          </div>
        )}

        {/* Live Threshold Crossed Notification Banner */}
        {bannerToast && (
          <div
            role="alert"
            className={`mx-4 sm:mx-6 lg:mx-8 mt-4 rounded-2xl px-4 py-3.5 border-2 border-[#141824] bento-shadow flex items-start sm:items-center justify-between gap-3 ${
              bannerToast.severity === 'critical'
                ? 'bg-[#FECDD3] dark:bg-rose-950/80 text-[#141824] dark:text-rose-100'
                : 'bg-[#FEF08A] dark:bg-amber-950/80 text-[#141824] dark:text-amber-100'
            }`}
          >
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              {bannerToast.severity === 'critical' ? (
                <ShieldAlert size={19} className="text-[#E11D48] dark:text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
              ) : (
                <AlertTriangle size={19} className="text-[#B45309] dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
              )}
              <p className="text-xs sm:text-sm font-bold leading-snug">
                <strong className="font-extrabold">{bannerToast.title}:</strong> {bannerToast.message}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setNotifPanelOpen(true);
                  setBannerToast(null);
                }}
                className="sticker-badge px-3 py-1 rounded-full bg-white text-[#141824] text-xs font-extrabold whitespace-nowrap"
              >
                View
              </button>
              <button
                type="button"
                onClick={() => setBannerToast(null)}
                aria-label="Dismiss notification alert"
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        )}

        {/* Main Scrollable Canvas */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 lg:pt-7">
          {activeTab === 'analytics' && (
            <AnalyticsPage
              state={state}
              activeMonth={activeMonth}
              currentMonthKey={currentMonthKey}
              currentDayOfMonth={referenceDay}
              summary={summary}
              onSelectMonth={(m) => setActiveMonth(m)}
              onNavigateToBudgets={() => setActiveTab('budgets')}
            />
          )}

          {activeTab === 'overview' && (
            <OverviewPage
              state={state}
              activeMonth={activeMonth}
              summary={summary}
              alerts={alerts}
              tips={tips}
              todayStr={todayStr}
              onOpenAddModal={handleOpenAddModal}
              onEditTransaction={handleEditTransaction}
              onNavigate={(tab) => setActiveTab(tab)}
              onToggleNoSpendDay={handleToggleNoSpendDay}
              onBoostGoal={handleBoostGoal}
              onToggleAppliedTip={handleToggleAppliedTip}
            />
          )}

          {activeTab === 'activity' && (
            <ActivityPage
              state={state}
              activeMonth={activeMonth}
              onOpenAddModal={() => handleOpenAddModal()}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={handleDeleteTransaction}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetsPage
              state={state}
              summary={summary}
              alerts={alerts}
              tips={tips}
              onUpdateBudget={handleUpdateBudget}
              onUpdateAlertSettings={handleUpdateAlertSettings}
              onAddGoal={handleAddGoal}
              onBoostGoal={handleBoostGoal}
              onDeleteGoal={handleDeleteGoal}
              onToggleAppliedTip={handleToggleAppliedTip}
            />
          )}

          {activeTab === 'backup' && (
            <BackupSettingsPage
              state={state}
              snapshots={snapshots}
              onChangePrimaryCurrency={async (currency) => {
                setState((prev) => ({ ...prev, primaryCurrency: currency }));
                const token = await getToken();
                if (token) {
                  apiClient.updateSettings(token, { primaryCurrency: currency }).catch(() => {});
                }
              }}
              onUpdateFxRate={async (currency, rateToEur) => {
                let nextPrefs: {
                  fxRatesToEur: Record<CurrencyCode, number>;
                  noSpendDays: string[];
                  appliedTipIds: string[];
                } | null = null;
                setState((prev) => {
                  const nextRates = { ...prev.fxRatesToEur, [currency]: rateToEur };
                  nextPrefs = {
                    fxRatesToEur: nextRates,
                    noSpendDays: prev.noSpendDays,
                    appliedTipIds: prev.appliedTipIds,
                  };
                  return { ...prev, fxRatesToEur: nextRates };
                });
                const token = await getToken();
                if (token && nextPrefs) {
                  apiClient.updatePreferences(token, nextPrefs).catch(() => {});
                }
              }}
              onResetFxRates={async () => {
                let nextPrefs: {
                  fxRatesToEur: Record<CurrencyCode, number>;
                  noSpendDays: string[];
                  appliedTipIds: string[];
                } | null = null;
                setState((prev) => {
                  nextPrefs = {
                    fxRatesToEur: { ...DEFAULT_FX_RATES },
                    noSpendDays: prev.noSpendDays,
                    appliedTipIds: prev.appliedTipIds,
                  };
                  return { ...prev, fxRatesToEur: { ...DEFAULT_FX_RATES } };
                });
                const token = await getToken();
                if (token && nextPrefs) {
                  apiClient.updatePreferences(token, nextPrefs).catch(() => {});
                }
              }}
              onToggleTheme={async (theme) => {
                setState((prev) => ({ ...prev, theme }));
                const token = await getToken();
                if (token) {
                  apiClient.updateSettings(token, { theme }).catch(() => {});
                }
              }}
              onRestoreState={async (restored) => {
                const normalized = {
                  ...createInitialAppState(),
                  ...restored,
                  notifications: restored.notifications || [],
                };
                setState(normalized);
                const token = await getToken();
                if (token) {
                  apiClient.restoreState(token, normalized).catch(() => {});
                }
              }}
              onCreateSnapshot={handleCreateSnapshot}
              onDeleteSnapshot={(id) =>
                setSnapshots((prev) => prev.filter((s) => s.id !== id))
              }
              onResetSampleData={async () => {
                const fresh = createInitialAppState();
                setState(fresh);
                setActiveMonth(currentMonthKey);
                const token = await getToken();
                if (token) {
                  apiClient.restoreState(token, fresh).catch(() => {});
                }
              }}
            />
          )}
        </main>
      </div>

      {/* Fixed iOS Bottom Tab Bar (Mobile Only) */}
      <nav
        aria-label="Mobile Tab Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 dark:bg-[#121722]/95 backdrop-blur-md border-t-2 border-[#141824] dark:border-slate-800 grid grid-cols-5 items-center px-1"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-all ${
                active
                  ? 'text-[#141824] dark:text-emerald-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <span
                className={`px-3 py-1 rounded-full transition-colors ${
                  active
                    ? 'bg-[#00C853] border-2 border-[#141824] text-[#141824]'
                    : ''
                }`}
              >
                {renderNavIcon(item.id, 17)}
              </span>
              <span className="text-[10px] font-extrabold tracking-tight whitespace-nowrap">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Budget Notifications Slide-over */}
      <NotificationPanel
        isOpen={notifPanelOpen}
        notifications={state.notifications}
        onClose={() => setNotifPanelOpen(false)}
        onMarkRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onOpenBudgets={() => setActiveTab('budgets')}
      />

      {/* Transaction Add / Edit Sheet */}
      <TransactionModal
        isOpen={modalOpen}
        defaultCurrency={state.primaryCurrency}
        defaultDate={todayStr}
        initialDraft={modalDraft}
        editingTransaction={editingTx}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
          setModalDraft(null);
        }}
        onSave={handleSaveTransaction}
      />
    </div>
  );
}
