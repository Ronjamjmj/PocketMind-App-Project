import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  primaryCurrency: text('primary_currency').notNull().default('EUR'),
  warningThresholdPct: integer('warning_threshold_pct').notNull().default(80),
  paceAlertEnabled: boolean('pace_alert_enabled').notNull().default(true),
  theme: text('theme').notNull().default('light'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const transactions = pgTable('transactions', {
  id: serial('id').primaryKey(),
  clientId: text('client_id').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(), // 'income' | 'expense'
  title: text('title').notNull(),
  amount: doublePrecision('amount').notNull(),
  currency: text('currency').notNull(),
  category: text('category').notNull(),
  date: text('date').notNull(), // YYYY-MM-DD
  note: text('note'),
  recurring: boolean('recurring').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const categoryBudgets = pgTable(
  'category_budgets',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull(),
    monthlyLimit: doublePrecision('monthly_limit').notNull(),
    currency: text('currency').notNull().default('EUR'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('category_budgets_user_cat_idx').on(table.userId, table.category)]
);

export const savingsGoals = pgTable('savings_goals', {
  id: serial('id').primaryKey(),
  clientId: text('client_id').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  targetAmount: doublePrecision('target_amount').notNull(),
  savedAmount: doublePrecision('saved_amount').notNull().default(0),
  currency: text('currency').notNull().default('EUR'),
  deadline: text('deadline'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const budgetNotifications = pgTable(
  'budget_notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    monthKey: text('month_key').notNull(),
    category: text('category').notNull(),
    thresholdPct: integer('threshold_pct').notNull(), // 80 or 100
    utilizationPct: integer('utilization_pct').notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    severity: text('severity').notNull(), // 'warning' | 'critical'
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('budget_notif_user_month_cat_thresh_idx').on(
      table.userId,
      table.monthKey,
      table.category,
      table.thresholdPct
    ),
  ]
);

export const userPreferences = pgTable('user_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  fxRatesJson: text('fx_rates_json').notNull(),
  noSpendDaysJson: text('no_spend_days_json').notNull(),
  appliedTipIdsJson: text('applied_tip_ids_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Drizzle Relations
export const usersRelations = relations(users, ({ many, one }) => ({
  transactions: many(transactions),
  categoryBudgets: many(categoryBudgets),
  savingsGoals: many(savingsGoals),
  budgetNotifications: many(budgetNotifications),
  preferences: one(userPreferences, {
    fields: [users.id],
    references: [userPreferences.userId],
  }),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  user: one(users, {
    fields: [transactions.userId],
    references: [users.id],
  }),
}));

export const categoryBudgetsRelations = relations(categoryBudgets, ({ one }) => ({
  user: one(users, {
    fields: [categoryBudgets.userId],
    references: [users.id],
  }),
}));

export const savingsGoalsRelations = relations(savingsGoals, ({ one }) => ({
  user: one(users, {
    fields: [savingsGoals.userId],
    references: [users.id],
  }),
}));

export const budgetNotificationsRelations = relations(budgetNotifications, ({ one }) => ({
  user: one(users, {
    fields: [budgetNotifications.userId],
    references: [users.id],
  }),
}));
