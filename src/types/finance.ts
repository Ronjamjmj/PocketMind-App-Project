export type CurrencyCode = 'EUR' | 'USD' | 'GBP' | 'CHF' | 'JPY' | 'CAD';

export type TransactionType = 'income' | 'expense';

export type ExpenseCategoryId =
  | 'rent'
  | 'groceries'
  | 'dining'
  | 'transport'
  | 'shopping'
  | 'subscriptions'
  | 'utilities'
  | 'health'
  | 'leisure';

export type IncomeCategoryId =
  | 'salary'
  | 'vinted'
  | 'refunds'
  | 'freelance'
  | 'gifts';

export type CategoryId = ExpenseCategoryId | IncomeCategoryId;

export interface Transaction {
  id: string;
  type: TransactionType;
  title: string;
  amount: number;
  currency: CurrencyCode;
  category: CategoryId;
  date: string; // YYYY-MM-DD
  note?: string;
  recurring?: boolean;
  createdAt: string;
}

export interface CategoryBudgetEntry {
  monthlyLimit: number;
  currency: CurrencyCode;
}

export interface AlertSettings {
  warningThresholdPct: number; // e.g. 80
  paceAlertEnabled: boolean;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  currency: CurrencyCode;
  deadline?: string;
}

export interface BudgetAlert {
  id: string;
  category?: ExpenseCategoryId;
  title: string;
  message: string;
  severity: 'warning' | 'critical' | 'info';
  utilizationPct: number;
  spent: number;
  limit: number;
}

export interface SavingTip {
  id: string;
  title: string;
  body: string;
  potentialMonthlySaving: number;
  category?: ExpenseCategoryId;
  tag: string;
  personalized: boolean;
}

export interface BudgetNotificationItem {
  id: string;
  monthKey: string;
  category: ExpenseCategoryId;
  thresholdPct: 80 | 100;
  utilizationPct: number;
  title: string;
  message: string;
  severity: 'warning' | 'critical';
  isRead: boolean;
  createdAt: string;
}

export interface AppDataState {
  version: number;
  primaryCurrency: CurrencyCode;
  fxRatesToEur: Record<CurrencyCode, number>;
  transactions: Transaction[];
  budgets: Record<ExpenseCategoryId, CategoryBudgetEntry>;
  alertSettings: AlertSettings;
  savingsGoals: SavingsGoal[];
  noSpendDays: string[]; // YYYY-MM-DD
  appliedTipIds: string[];
  notifications: BudgetNotificationItem[];
  theme: 'light' | 'dark';
}

export interface LocalBackupSnapshot {
  id: string;
  createdAt: string;
  label: string;
  transactionCount: number;
  payload: AppDataState;
}

export interface MonthlySummary {
  monthKey: string;
  income: number;
  expenses: number;
  netSaved: number;
  savingsRatePct: number;
  incomeByCategory: Record<IncomeCategoryId, number>;
  expenseByCategory: Record<ExpenseCategoryId, number>;
  dailySpend: { day: number; amount: number; cumulative: number }[];
  transactionCount: number;
}
