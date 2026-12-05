import type {
  AppDataState,
  BudgetNotificationItem,
  CurrencyCode,
  ExpenseCategoryId,
  SavingsGoal,
  Transaction,
} from '../types/finance';

async function authFetch(token: string, url: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    let errMsg = 'Request failed';
    try {
      const data = await res.json();
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(errMsg);
  }
  if (res.status === 204) return null;
  return res.json();
}

export const apiClient = {
  bootstrap(token: string): Promise<AppDataState> {
    return authFetch(token, '/api/bootstrap');
  },
  createTransaction(token: string, tx: Transaction) {
    return authFetch(token, '/api/transactions', {
      method: 'POST',
      body: JSON.stringify(tx),
    });
  },
  updateTransaction(
    token: string,
    clientId: string,
    tx: Omit<Transaction, 'id' | 'createdAt'>
  ) {
    return authFetch(token, `/api/transactions/${encodeURIComponent(clientId)}`, {
      method: 'PUT',
      body: JSON.stringify(tx),
    });
  },
  deleteTransaction(token: string, clientId: string) {
    return authFetch(token, `/api/transactions/${encodeURIComponent(clientId)}`, {
      method: 'DELETE',
    });
  },
  upsertBudget(
    token: string,
    category: ExpenseCategoryId,
    monthlyLimit: number,
    currency: CurrencyCode
  ) {
    return authFetch(token, `/api/budgets/${encodeURIComponent(category)}`, {
      method: 'PUT',
      body: JSON.stringify({ monthlyLimit, currency }),
    });
  },
  updateSettings(
    token: string,
    patch: Partial<{
      primaryCurrency: CurrencyCode;
      warningThresholdPct: number;
      paceAlertEnabled: boolean;
      theme: 'light' | 'dark';
    }>
  ) {
    return authFetch(token, '/api/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },
  updatePreferences(
    token: string,
    prefs: {
      fxRatesToEur: Record<CurrencyCode, number>;
      noSpendDays: string[];
      appliedTipIds: string[];
    }
  ) {
    return authFetch(token, '/api/preferences', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    });
  },
  createGoal(token: string, goal: SavingsGoal) {
    return authFetch(token, '/api/goals', {
      method: 'POST',
      body: JSON.stringify(goal),
    });
  },
  updateGoalSaved(token: string, clientId: string, savedAmount: number) {
    return authFetch(token, `/api/goals/${encodeURIComponent(clientId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ savedAmount }),
    });
  },
  deleteGoal(token: string, clientId: string) {
    return authFetch(token, `/api/goals/${encodeURIComponent(clientId)}`, {
      method: 'DELETE',
    });
  },
  syncNotifications(token: string, notifications: BudgetNotificationItem[]) {
    return authFetch(token, '/api/notifications/sync', {
      method: 'POST',
      body: JSON.stringify({ notifications }),
    });
  },
  markNotificationRead(
    token: string,
    payload: { monthKey?: string; category?: string; thresholdPct?: number }
  ) {
    return authFetch(token, '/api/notifications/read', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  restoreState(token: string, state: AppDataState) {
    return authFetch(token, '/api/restore', {
      method: 'POST',
      body: JSON.stringify(state),
    });
  },
};
