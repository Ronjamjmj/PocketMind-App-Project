import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  createGoalForUser,
  createTransactionForUser,
  deleteGoalForUser,
  deleteTransactionForUser,
  getBootstrapStateForUser,
  markNotificationsReadForUser,
  restoreFullStateForUser,
  syncNotificationsForUser,
  updateGoalSavedAmountForUser,
  updatePreferencesForUser,
  updateTransactionForUser,
  updateUserSettingsForUser,
  upsertBudgetForUser,
} from './src/db/repository.ts';
import { type AuthRequest, requireAuth } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '2mb' }));

// Authenticated Cloud SQL API endpoints
app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || 'user@pocketmint.app';
    const data = await getBootstrapStateForUser(uid, email);
    res.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load workspace';
    res.status(500).json({ error: message });
  }
});

app.post('/api/transactions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || 'user@pocketmint.app';
    const tx = req.body;
    if (!tx || !tx.id || !tx.title || typeof tx.amount !== 'number') {
      res.status(400).json({ error: 'Invalid transaction payload' });
      return;
    }
    const created = await createTransactionForUser(uid, email, tx);
    res.status(201).json(created);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create transaction';
    res.status(500).json({ error: message });
  }
});

app.put('/api/transactions/:clientId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const clientId = String(req.params.clientId);
    const updated = await updateTransactionForUser(uid, clientId, req.body);
    res.json(updated);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update transaction';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/transactions/:clientId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const clientId = String(req.params.clientId);
    await deleteTransactionForUser(uid, clientId);
    res.status(204).end();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete transaction';
    res.status(500).json({ error: message });
  }
});

app.put('/api/budgets/:category', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || 'user@pocketmint.app';
    const category = String(req.params.category);
    const { monthlyLimit, currency } = req.body;
    if (typeof monthlyLimit !== 'number' || !currency) {
      res.status(400).json({ error: 'Invalid budget payload' });
      return;
    }
    const row = await upsertBudgetForUser(uid, email, category as never, monthlyLimit, currency);
    res.json(row);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update budget';
    res.status(500).json({ error: message });
  }
});

app.put('/api/settings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || 'user@pocketmint.app';
    const updated = await updateUserSettingsForUser(uid, email, req.body);
    res.json(updated);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update settings';
    res.status(500).json({ error: message });
  }
});

app.put('/api/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || 'user@pocketmint.app';
    const updated = await updatePreferencesForUser(uid, email, req.body);
    res.json(updated);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update preferences';
    res.status(500).json({ error: message });
  }
});

app.post('/api/goals', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || 'user@pocketmint.app';
    const created = await createGoalForUser(uid, email, req.body);
    res.status(201).json(created);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create goal';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/goals/:clientId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const clientId = String(req.params.clientId);
    const { savedAmount } = req.body;
    await updateGoalSavedAmountForUser(uid, clientId, Number(savedAmount));
    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update goal';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/goals/:clientId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const clientId = String(req.params.clientId);
    await deleteGoalForUser(uid, clientId);
    res.status(204).end();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete goal';
    res.status(500).json({ error: message });
  }
});

app.post('/api/notifications/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || 'user@pocketmint.app';
    const { notifications } = req.body;
    if (Array.isArray(notifications)) {
      await syncNotificationsForUser(uid, email, notifications);
    }
    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to sync notifications';
    res.status(500).json({ error: message });
  }
});

app.post('/api/notifications/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    await markNotificationsReadForUser(uid, req.body || {});
    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to mark notifications read';
    res.status(500).json({ error: message });
  }
});

app.post('/api/restore', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || 'user@pocketmint.app';
    await restoreFullStateForUser(uid, email, req.body);
    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to restore state';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PocketMint server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
