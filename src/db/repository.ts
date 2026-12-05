import { and, desc, eq } from 'drizzle-orm';
import { createInitialAppState, DEFAULT_FX_RATES, EXPENSE_CATEGORIES } from '../data/categories.ts';
import type {
  AppDataState,
  BudgetNotificationItem,
  CategoryBudgetEntry,
  CurrencyCode,
  ExpenseCategoryId,
  SavingsGoal,
  Transaction,
} from '../types/finance.ts';
import { db } from './index.ts';
import {
  budgetNotifications,
  categoryBudgets,
  savingsGoals,
  transactions,
  userPreferences,
  users,
} from './schema.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`${context}:`, error);
  throw new Error('Database operation failed. Please try again later.', { cause: error });
}

export async function getOrCreateUser(uid: string, email: string) {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();
    return result[0];
  } catch (error) {
    wrapDbError('getOrCreateUser failed', error);
  }
}

export async function seedInitialUserWorkspace(userId: number) {
  try {
    const seed = createInitialAppState();

    if (seed.transactions.length > 0) {
      await db
        .insert(transactions)
        .values(
          seed.transactions.map((t) => ({
            clientId: `${userId}-${t.id}`,
            userId,
            type: t.type,
            title: t.title,
            amount: t.amount,
            currency: t.currency,
            category: t.category,
            date: t.date,
            note: t.note ?? null,
            recurring: Boolean(t.recurring),
          }))
        )
        .onConflictDoNothing();
    }

    const budgetRows = EXPENSE_CATEGORIES.map((cat) => ({
      userId,
      category: cat.id,
      monthlyLimit: seed.budgets[cat.id].monthlyLimit,
      currency: seed.budgets[cat.id].currency,
    }));
    await db.insert(categoryBudgets).values(budgetRows).onConflictDoNothing();

    if (seed.savingsGoals.length > 0) {
      await db
        .insert(savingsGoals)
        .values(
          seed.savingsGoals.map((g) => ({
            clientId: `${userId}-${g.id}`,
            userId,
            name: g.name,
            targetAmount: g.targetAmount,
            savedAmount: g.savedAmount,
            currency: g.currency,
            deadline: g.deadline ?? null,
          }))
        )
        .onConflictDoNothing();
    }

    await db
      .insert(userPreferences)
      .values({
        userId,
        fxRatesJson: JSON.stringify(seed.fxRatesToEur),
        noSpendDaysJson: JSON.stringify(seed.noSpendDays),
        appliedTipIdsJson: JSON.stringify(seed.appliedTipIds),
      })
      .onConflictDoNothing();
  } catch (error) {
    wrapDbError('seedInitialUserWorkspace failed', error);
  }
}

export async function getBootstrapStateForUser(uid: string, email: string): Promise<AppDataState> {
  try {
    const user = await getOrCreateUser(uid, email);

    let txRows = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, user.id))
      .orderBy(desc(transactions.date), desc(transactions.createdAt));

    let budgetRows = await db
      .select()
      .from(categoryBudgets)
      .where(eq(categoryBudgets.userId, user.id));

    if (txRows.length === 0 && budgetRows.length === 0) {
      await seedInitialUserWorkspace(user.id);
      txRows = await db
        .select()
        .from(transactions)
        .where(eq(transactions.userId, user.id))
        .orderBy(desc(transactions.date), desc(transactions.createdAt));
      budgetRows = await db
        .select()
        .from(categoryBudgets)
        .where(eq(categoryBudgets.userId, user.id));
    }

    const goalRows = await db
      .select()
      .from(savingsGoals)
      .where(eq(savingsGoals.userId, user.id))
      .orderBy(savingsGoals.id);

    const notifRows = await db
      .select()
      .from(budgetNotifications)
      .where(eq(budgetNotifications.userId, user.id))
      .orderBy(desc(budgetNotifications.createdAt));

    const prefRows = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, user.id));

    const pref = prefRows[0];
    const seed = createInitialAppState();
    const budgetsMap: Record<ExpenseCategoryId, CategoryBudgetEntry> = { ...seed.budgets };
    for (const row of budgetRows) {
      if (row.category in budgetsMap) {
        budgetsMap[row.category as ExpenseCategoryId] = {
          monthlyLimit: row.monthlyLimit,
          currency: row.currency as CurrencyCode,
        };
      }
    }

    const mappedTransactions: Transaction[] = txRows.map((row) => ({
      id: row.clientId,
      type: row.type as 'income' | 'expense',
      title: row.title,
      amount: row.amount,
      currency: row.currency as CurrencyCode,
      category: row.category as Transaction['category'],
      date: row.date,
      note: row.note ?? undefined,
      recurring: row.recurring,
      createdAt: row.createdAt.toISOString(),
    }));

    const mappedGoals: SavingsGoal[] = goalRows.map((g) => ({
      id: g.clientId,
      name: g.name,
      targetAmount: g.targetAmount,
      savedAmount: g.savedAmount,
      currency: g.currency as CurrencyCode,
      deadline: g.deadline ?? undefined,
    }));

    const mappedNotifs: BudgetNotificationItem[] = notifRows.map((n) => ({
      id: `notif-${n.monthKey}-${n.category}-${n.thresholdPct}`,
      monthKey: n.monthKey,
      category: n.category as ExpenseCategoryId,
      thresholdPct: n.thresholdPct === 100 ? 100 : 80,
      utilizationPct: n.utilizationPct,
      title: n.title,
      message: n.message,
      severity: n.severity === 'critical' ? 'critical' : 'warning',
      isRead: n.isRead,
      createdAt: n.createdAt.toISOString(),
    }));

    return {
      version: 1,
      primaryCurrency: user.primaryCurrency as CurrencyCode,
      fxRatesToEur: pref ? JSON.parse(pref.fxRatesJson) : { ...DEFAULT_FX_RATES },
      transactions: mappedTransactions,
      budgets: budgetsMap,
      alertSettings: {
        warningThresholdPct: user.warningThresholdPct,
        paceAlertEnabled: user.paceAlertEnabled,
      },
      savingsGoals: mappedGoals,
      noSpendDays: pref ? JSON.parse(pref.noSpendDaysJson) : [],
      appliedTipIds: pref ? JSON.parse(pref.appliedTipIdsJson) : [],
      notifications: mappedNotifs,
      theme: user.theme === 'dark' ? 'dark' : 'light',
    };
  } catch (error) {
    wrapDbError('getBootstrapStateForUser failed', error);
  }
}

export async function createTransactionForUser(uid: string, email: string, tx: Transaction) {
  try {
    const user = await getOrCreateUser(uid, email);
    const [inserted] = await db
      .insert(transactions)
      .values({
        clientId: tx.id,
        userId: user.id,
        type: tx.type,
        title: tx.title,
        amount: tx.amount,
        currency: tx.currency,
        category: tx.category,
        date: tx.date,
        note: tx.note ?? null,
        recurring: Boolean(tx.recurring),
      })
      .returning();
    return inserted;
  } catch (error) {
    wrapDbError('createTransactionForUser failed', error);
  }
}

export async function updateTransactionForUser(
  uid: string,
  clientId: string,
  tx: Omit<Transaction, 'id' | 'createdAt'>
) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid));
    const user = userRows[0];
    if (!user) throw new Error('User not found');

    const [updated] = await db
      .update(transactions)
      .set({
        type: tx.type,
        title: tx.title,
        amount: tx.amount,
        currency: tx.currency,
        category: tx.category,
        date: tx.date,
        note: tx.note ?? null,
        recurring: Boolean(tx.recurring),
      })
      .where(and(eq(transactions.clientId, clientId), eq(transactions.userId, user.id)))
      .returning();
    return updated;
  } catch (error) {
    wrapDbError('updateTransactionForUser failed', error);
  }
}

export async function deleteTransactionForUser(uid: string, clientId: string) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid));
    const user = userRows[0];
    if (!user) return;
    await db
      .delete(transactions)
      .where(and(eq(transactions.clientId, clientId), eq(transactions.userId, user.id)));
  } catch (error) {
    wrapDbError('deleteTransactionForUser failed', error);
  }
}

export async function upsertBudgetForUser(
  uid: string,
  email: string,
  category: ExpenseCategoryId,
  monthlyLimit: number,
  currency: CurrencyCode
) {
  try {
    const user = await getOrCreateUser(uid, email);
    const [row] = await db
      .insert(categoryBudgets)
      .values({
        userId: user.id,
        category,
        monthlyLimit,
        currency,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [categoryBudgets.userId, categoryBudgets.category],
        set: {
          monthlyLimit,
          currency,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('upsertBudgetForUser failed', error);
  }
}

export async function updateUserSettingsForUser(
  uid: string,
  email: string,
  patch: Partial<{
    primaryCurrency: CurrencyCode;
    warningThresholdPct: number;
    paceAlertEnabled: boolean;
    theme: 'light' | 'dark';
  }>
) {
  try {
    const user = await getOrCreateUser(uid, email);
    const [updated] = await db
      .update(users)
      .set({
        ...(patch.primaryCurrency ? { primaryCurrency: patch.primaryCurrency } : {}),
        ...(typeof patch.warningThresholdPct === 'number'
          ? { warningThresholdPct: patch.warningThresholdPct }
          : {}),
        ...(typeof patch.paceAlertEnabled === 'boolean'
          ? { paceAlertEnabled: patch.paceAlertEnabled }
          : {}),
        ...(patch.theme ? { theme: patch.theme } : {}),
      })
      .where(eq(users.id, user.id))
      .returning();
    return updated;
  } catch (error) {
    wrapDbError('updateUserSettingsForUser failed', error);
  }
}

export async function updatePreferencesForUser(
  uid: string,
  email: string,
  prefs: {
    fxRatesToEur: Record<CurrencyCode, number>;
    noSpendDays: string[];
    appliedTipIds: string[];
  }
) {
  try {
    const user = await getOrCreateUser(uid, email);
    const [row] = await db
      .insert(userPreferences)
      .values({
        userId: user.id,
        fxRatesJson: JSON.stringify(prefs.fxRatesToEur),
        noSpendDaysJson: JSON.stringify(prefs.noSpendDays),
        appliedTipIdsJson: JSON.stringify(prefs.appliedTipIds),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: {
          fxRatesJson: JSON.stringify(prefs.fxRatesToEur),
          noSpendDaysJson: JSON.stringify(prefs.noSpendDays),
          appliedTipIdsJson: JSON.stringify(prefs.appliedTipIds),
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('updatePreferencesForUser failed', error);
  }
}

export async function createGoalForUser(uid: string, email: string, goal: SavingsGoal) {
  try {
    const user = await getOrCreateUser(uid, email);
    const [row] = await db
      .insert(savingsGoals)
      .values({
        clientId: goal.id,
        userId: user.id,
        name: goal.name,
        targetAmount: goal.targetAmount,
        savedAmount: goal.savedAmount,
        currency: goal.currency,
        deadline: goal.deadline ?? null,
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createGoalForUser failed', error);
  }
}

export async function updateGoalSavedAmountForUser(
  uid: string,
  clientId: string,
  savedAmount: number
) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid));
    const user = userRows[0];
    if (!user) return;
    await db
      .update(savingsGoals)
      .set({ savedAmount })
      .where(and(eq(savingsGoals.clientId, clientId), eq(savingsGoals.userId, user.id)));
  } catch (error) {
    wrapDbError('updateGoalSavedAmountForUser failed', error);
  }
}

export async function deleteGoalForUser(uid: string, clientId: string) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid));
    const user = userRows[0];
    if (!user) return;
    await db
      .delete(savingsGoals)
      .where(and(eq(savingsGoals.clientId, clientId), eq(savingsGoals.userId, user.id)));
  } catch (error) {
    wrapDbError('deleteGoalForUser failed', error);
  }
}

export async function syncNotificationsForUser(
  uid: string,
  email: string,
  items: BudgetNotificationItem[]
) {
  try {
    const user = await getOrCreateUser(uid, email);
    for (const item of items) {
      await db
        .insert(budgetNotifications)
        .values({
          userId: user.id,
          monthKey: item.monthKey,
          category: item.category,
          thresholdPct: item.thresholdPct,
          utilizationPct: item.utilizationPct,
          title: item.title,
          message: item.message,
          severity: item.severity,
          isRead: item.isRead,
        })
        .onConflictDoUpdate({
          target: [
            budgetNotifications.userId,
            budgetNotifications.monthKey,
            budgetNotifications.category,
            budgetNotifications.thresholdPct,
          ],
          set: {
            utilizationPct: item.utilizationPct,
            title: item.title,
            message: item.message,
            severity: item.severity,
          },
        });
    }
  } catch (error) {
    wrapDbError('syncNotificationsForUser failed', error);
  }
}

export async function markNotificationsReadForUser(
  uid: string,
  opts: { monthKey?: string; category?: string; thresholdPct?: number }
) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid));
    const user = userRows[0];
    if (!user) return;

    if (opts.monthKey && opts.category && typeof opts.thresholdPct === 'number') {
      await db
        .update(budgetNotifications)
        .set({ isRead: true })
        .where(
          and(
            eq(budgetNotifications.userId, user.id),
            eq(budgetNotifications.monthKey, opts.monthKey),
            eq(budgetNotifications.category, opts.category),
            eq(budgetNotifications.thresholdPct, opts.thresholdPct)
          )
        );
    } else {
      await db
        .update(budgetNotifications)
        .set({ isRead: true })
        .where(eq(budgetNotifications.userId, user.id));
    }
  } catch (error) {
    wrapDbError('markNotificationsReadForUser failed', error);
  }
}

export async function restoreFullStateForUser(uid: string, email: string, state: AppDataState) {
  try {
    const user = await getOrCreateUser(uid, email);
    await db
      .update(users)
      .set({
        primaryCurrency: state.primaryCurrency,
        warningThresholdPct: state.alertSettings.warningThresholdPct,
        paceAlertEnabled: state.alertSettings.paceAlertEnabled,
        theme: state.theme,
      })
      .where(eq(users.id, user.id));

    await db.delete(transactions).where(eq(transactions.userId, user.id));
    if (state.transactions.length > 0) {
      await db.insert(transactions).values(
        state.transactions.map((t) => ({
          clientId: `${user.id}-${t.id}`,
          userId: user.id,
          type: t.type,
          title: t.title,
          amount: t.amount,
          currency: t.currency,
          category: t.category,
          date: t.date,
          note: t.note ?? null,
          recurring: Boolean(t.recurring),
        }))
      );
    }

    await db.delete(categoryBudgets).where(eq(categoryBudgets.userId, user.id));
    const budgetEntries = EXPENSE_CATEGORIES.map((c) => ({
      userId: user.id,
      category: c.id,
      monthlyLimit: state.budgets[c.id]?.monthlyLimit ?? 100,
      currency: state.budgets[c.id]?.currency ?? state.primaryCurrency,
    }));
    await db.insert(categoryBudgets).values(budgetEntries);

    await db.delete(savingsGoals).where(eq(savingsGoals.userId, user.id));
    if (state.savingsGoals.length > 0) {
      await db.insert(savingsGoals).values(
        state.savingsGoals.map((g) => ({
          clientId: `${user.id}-${g.id}`,
          userId: user.id,
          name: g.name,
          targetAmount: g.targetAmount,
          savedAmount: g.savedAmount,
          currency: g.currency,
          deadline: g.deadline ?? null,
        }))
      );
    }

    await updatePreferencesForUser(uid, email, {
      fxRatesToEur: state.fxRatesToEur,
      noSpendDays: state.noSpendDays,
      appliedTipIds: state.appliedTipIds,
    });
  } catch (error) {
    wrapDbError('restoreFullStateForUser failed', error);
  }
}
