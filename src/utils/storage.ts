import { createInitialAppState } from '../data/categories';
import type { AppDataState, LocalBackupSnapshot } from '../types/finance';

const STORAGE_KEY = 'pocketmint_state_v1';
const SNAPSHOTS_KEY = 'pocketmint_snapshots_v1';

export function loadAppState(): AppDataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialAppState();
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    if (!parsed || !Array.isArray(parsed.transactions) || !parsed.budgets) {
      return createInitialAppState();
    }
    const base = createInitialAppState();
    return {
      ...base,
      ...parsed,
      fxRatesToEur: { ...base.fxRatesToEur, ...(parsed.fxRatesToEur || {}) },
      budgets: { ...base.budgets, ...(parsed.budgets || {}) },
      alertSettings: { ...base.alertSettings, ...(parsed.alertSettings || {}) },
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    };
  } catch {
    return createInitialAppState();
  }
}

export function saveAppState(state: AppDataState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota full or unavailable
  }
}

export function loadSnapshots(): LocalBackupSnapshot[] {
  try {
    const raw = localStorage.getItem(SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSnapshots(snapshots: LocalBackupSnapshot[]): void {
  try {
    localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snapshots.slice(0, 10)));
  } catch {
    // Ignore storage error
  }
}
